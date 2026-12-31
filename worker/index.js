export const DEFAULT_STATION_ID = "rhein-mannheim";
export const SUMMARY_BASE_URL =
  "https://api.wasserspiegel.info/api/v1/stations";
export const UPSTREAM_URL = `${SUMMARY_BASE_URL}/${DEFAULT_STATION_ID}/summary?period=P10D`;

export const UPSTREAM_TIMEOUT_MS = 5000;
export const CACHE_TTL_SECONDS = 300;
export const CACHE_KEY_URL = "https://wasserspiegel.info/api/preview";
export const MAX_STATION_ID_LENGTH = 64;

const STATION_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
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

function parseStationId(url) {
  const values = url.searchParams.getAll("station");
  if (values.length === 0) return { stationId: DEFAULT_STATION_ID };
  if (values.length > 1) return { error: "duplicate station parameter" };
  const stationId = values[0];
  if (
    stationId.length === 0 ||
    stationId.length > MAX_STATION_ID_LENGTH ||
    !STATION_SLUG.test(stationId)
  ) {
    return { error: "invalid station parameter" };
  }
  return { stationId };
}

export function reduceSummary(payload) {
  if (!payload || typeof payload !== "object") return null;

  const station = payload.station;
  if (!station || typeof station !== "object") return null;

  const name = nonEmptyString(station.name);
  const water = nonEmptyString(station.water);
  const km = finiteNumber(station.location?.km);
  if (!name || !water) return null;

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
  let requestUrl;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return errorResponse(400, "invalid_request");
  }
  if (requestUrl.pathname !== "/api/preview") {
    return errorResponse(404, "not_found");
  }
  if (request.method !== "GET") {
    return errorResponse(405, "method_not_allowed", { allow: "GET" });
  }

  const parsed = parseStationId(requestUrl);
  if (parsed.error) {
    return errorResponse(400, "invalid_station");
  }
  const stationId = parsed.stationId;
  const upstreamUrl = `${SUMMARY_BASE_URL}/${stationId}/summary?period=P10D`;

  const cache = deps.cache ?? globalThis.caches?.default ?? null;
  const cacheKeyUrl = `${CACHE_KEY_URL}?station=${stationId}`;
  const cacheKey = new Request(cacheKeyUrl, { method: "GET" });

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

  let payload;
  try {
    const upstream = await fetchImpl(upstreamUrl, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (upstream.status === 404) {
      try {
        await upstream.body?.cancel?.();
      } catch {
        // Ignoring a body cancel failure must not change the error response.
      }
      return errorResponse(404, "station_not_found");
    }
    if (!upstream.ok) {
      try {
        await upstream.body?.cancel?.();
      } catch {
        // Ignoring a body cancel failure must not change the error response.
      }
      return errorResponse(502, "upstream_unavailable");
    }
    payload = await upstream.json();
  } catch {
    return errorResponse(502, "upstream_unavailable");
  } finally {
    clearTimeout(timer);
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
