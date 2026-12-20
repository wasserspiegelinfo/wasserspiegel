import test from "node:test";
import assert from "node:assert/strict";

import { handlePreview, UPSTREAM_URL } from "./index.js";

const samplePayload = {
  station: {
    id: "rhein-mannheim",
    name: "MANNHEIM",
    water: "RHEIN",
    location: { km: 424.733, latitude: 49.48, longitude: 8.45 },
    external_ids: [{ name: "pegelonline", id: "secret-id" }],
  },
  characteristic_values: [{ shortname: "MW", value: 293 }],
  water_level: {
    latest: {
      timestamp: "2026-12-20T16:00:00Z",
      value: 211,
      unit: "cm",
    },
    trend: {
      p1d: { value: -10.8125, unit: "cm" },
      p3d: { value: -28.8646, unit: "cm" },
    },
    observations: [
      { timestamp: "2026-12-19T16:00:00Z", value: 220, unit: "cm" },
      { timestamp: "2026-12-20T16:00:00Z", value: 211, unit: "cm" },
    ],
  },
};

function upstreamResponse(body, status = 200) {
  return new Response(
    typeof body === "string" ? body : JSON.stringify(body),
    {
      status,
      headers: { "content-type": "application/json" },
    },
  );
}

test("GET returns reduced station, latest, trends, and observations", async () => {
  let requestedUrl;
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    {
      fetchImpl: async (url) => {
        requestedUrl = url;
        return upstreamResponse(samplePayload);
      },
    },
  );

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.equal(requestedUrl, UPSTREAM_URL);

  const body = await response.json();
  assert.deepEqual(body, {
    station: { name: "MANNHEIM", water: "RHEIN", km: 424.733 },
    latest: { value: 211, unit: "cm", timestamp: "2026-12-20T16:00:00Z" },
    trend: { p1d: -10.8125, p3d: -28.8646 },
    observations: [
      { timestamp: "2026-12-19T16:00:00Z", value: 220 },
      { timestamp: "2026-12-20T16:00:00Z", value: 211 },
    ],
  });
  assert.equal("characteristic_values" in body, false);
  assert.equal("external_ids" in body.station, false);
});

test("missing latest reading returns station with null latest and empty observations", async () => {
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    {
      fetchImpl: async () =>
        upstreamResponse({
          station: { name: "MANNHEIM", water: "RHEIN", location: { km: 424.733 } },
          water_level: { latest: null, trend: {}, observations: [] },
        }),
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    station: { name: "MANNHEIM", water: "RHEIN", km: 424.733 },
    latest: null,
    trend: { p1d: null, p3d: null },
    observations: [],
  });
});

test("upstream HTTP failure returns 502 JSON error", async () => {
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    { fetchImpl: async () => upstreamResponse("upstream exploded", 500) },
  );

  assert.equal(response.status, 502);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "upstream_unavailable" });
});

test("malformed upstream payload returns 502 JSON error", async () => {
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    {
      fetchImpl: async () =>
        upstreamResponse({ station: { name: "MANNHEIM" }, water_level: {} }),
    },
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "upstream_unavailable" });
});

test("invalid JSON returns 502 JSON error", async () => {
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    { fetchImpl: async () => upstreamResponse("{not json", 200) },
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "upstream_unavailable" });
});

test("upstream timeout returns 502 JSON error", async () => {
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    {
      timeoutMs: 10,
      fetchImpl: (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    },
  );

  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "upstream_unavailable" });
});

test("successful response is cached and reused for 300 seconds", async () => {
  const entries = new Map();
  const cache = {
    async match(key) {
      const entry = entries.get(key.url);
      return entry ? entry.clone() : undefined;
    },
    async put(key, response) {
      entries.set(key.url, response.clone());
    },
  };
  let fetchCalls = 0;
  const deps = {
    cache,
    fetchImpl: async () => {
      fetchCalls += 1;
      return upstreamResponse(samplePayload);
    },
  };

  const first = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview?ignored=1"),
    deps,
  );
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "public, max-age=300");
  assert.equal(fetchCalls, 1);
  assert.equal(entries.size, 1);

  const second = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    deps,
  );
  assert.equal(second.status, 200);
  assert.equal(fetchCalls, 1);
  assert.deepEqual(await second.json(), await first.json());
});

test("upstream failures are not cached", async () => {
  let putCalls = 0;
  const cache = {
    async match() {
      return undefined;
    },
    async put() {
      putCalls += 1;
    },
  };

  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview"),
    {
      cache,
      fetchImpl: async () => upstreamResponse("failed", 500),
    },
  );

  assert.equal(response.status, 502);
  assert.equal(putCalls, 0);
});

test("non-GET method returns 405 without calling upstream", async () => {
  let called = false;
  const response = await handlePreview(
    new Request("https://wasserspiegel.info/api/preview", { method: "POST" }),
    {
      fetchImpl: async () => {
        called = true;
        return upstreamResponse(samplePayload);
      },
    },
  );

  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
  assert.equal(called, false);
  assert.deepEqual(await response.json(), { error: "method_not_allowed" });
});
