export const UPSTREAM_URL =
  "https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D";

export const UPSTREAM_TIMEOUT_MS = 5000;
export const CACHE_TTL_SECONDS = 300;
export const CACHE_KEY_URL = "https://wasserspiegel.info/api/preview";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const NO_STORE_HEADERS = { ...JSON_HEADERS, "cache-control": "no-store" };

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

function errorResponse(status, error, headers = {}) {
  return jsonResponse({ error }, status, { ...NO_STORE_HEADERS, ...headers });
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function validTimestamp(value) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    Number.isFinite(Date.parse(value))
    ? value
    : null;
}

export function reduceSummary(payload) {
  if (!payload || typeof payload !== "object") return null;

  const station = payload.station;
  if (!station || typeof station !== "object") return null;

  const name = nonEmptyString(station.name);
  const water = nonEmptyString(station.water);
  const km = finiteNumber(station.location?.km);
  if (!name || !water || km === null) return null;

  const waterLevel =
    payload.water_level && typeof payload.water_level === "object"
      ? payload.water_level
      : {};

  let latest = null;
  if (waterLevel.latest && typeof waterLevel.latest === "object") {
    const value = finiteNumber(waterLevel.latest.value);
    const timestamp = validTimestamp(waterLevel.latest.timestamp);
    if (value !== null && timestamp) {
      latest = {
        value,
        unit: nonEmptyString(waterLevel.latest.unit) ?? "cm",
        timestamp,
      };
    }
  }

  const observations = Array.isArray(waterLevel.observations)
    ? waterLevel.observations.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const value = finiteNumber(item.value);
      const timestamp = validTimestamp(item.timestamp);
      return value !== null && timestamp ? [{ timestamp, value }] : [];
    })
    : [];

  return {
    station: { name, water, km },
    latest,
    trend: {
      p1d: finiteNumber(waterLevel.trend?.p1d?.value),
      p3d: finiteNumber(waterLevel.trend?.p3d?.value),
    },
    observations,
  };
}

export async function handlePreview(request, deps = {}) {
  if (request.method !== "GET") {
    return errorResponse(405, "method_not_allowed", { allow: "GET" });
  }

  const cache = deps.cache ?? globalThis.caches?.default ?? null;
  const cacheKey = new Request(CACHE_KEY_URL, { method: "GET" });

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
    } catch {
      // A cache failure must not block live preview data.
    }
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? UPSTREAM_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let upstream;
  try {
    upstream = await fetchImpl(UPSTREAM_URL, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
  } catch {
    return errorResponse(502, "upstream_unavailable");
  } finally {
    clearTimeout(timer);
  }

  if (!upstream.ok) {
    return errorResponse(502, "upstream_unavailable");
  }

  let payload;
  try {
    payload = await upstream.json();
  } catch {
    return errorResponse(502, "upstream_unavailable");
  }

  const data = reduceSummary(payload);
  if (!data) {
    return errorResponse(502, "upstream_unavailable");
  }

  const response = jsonResponse(data, 200, {
    "cache-control": `public, max-age=${CACHE_TTL_SECONDS}`,
  });

  if (cache) {
    try {
      await cache.put(cacheKey, response.clone());
    } catch {
      // A cache failure must not block live preview data.
    }
  }

  return response;
}

export default {
  fetch(request) {
    return handlePreview(request);
  },
};
