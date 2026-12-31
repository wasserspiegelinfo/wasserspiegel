export const OVERVIEW_URL =
  "https://api.wasserspiegel.info/api/v1/map/overview?period=P90D";
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 14;

const SVG_NS = "http://www.w3.org/2000/svg";
const DEFAULT_BBOX = {
  min_lon: 5.65,
  min_lat: 47.1,
  max_lon: 15.2,
  max_lat: 55.15,
};

const TREND_STATUSES = new Set(["rising", "falling", "stable"]);
const LEVEL_STATUSES = new Set(["near_low", "normal", "near_high"]);

const STRINGS = {
  de: {
    locale: "de-DE",
    attributionText:
      "Kartengeometrie aus Natural-Earth-Daten (Länder, Orte) und Flussdaten von OpenStreetMap-Mitwirkenden (ODbL).",
    loading: "Karte und aktuelle Werte werden geladen ...",
    errorTitle: "Kartendaten konnten nicht geladen werden.",
    errorHint:
      "Die Karte braucht die Geometriedatei und die Wasserspiegel-API. Bitte versuche es gleich noch einmal.",
    retry: "Erneut versuchen",
    empty:
      "Für die Karte liegen gerade keine Stationen mit Koordinaten vor. Bitte versuche es später noch einmal.",
    unavailable: "nicht verfügbar",
    riverUnknown: "Gewässer unbekannt",
    measured: "Gemessen",
    currentLevel: "Aktueller Pegel",
    change1d: "1-Tages-Änderung",
    trend: "Trend",
    referenceLevel: "Referenzniveau",
    rangeStatusLabel: "90-Tage-Bereich",
    cardClose: "Stationskarte schließen",
    mapAria: "Karte der Pegelstände in Deutschland",
    listSummary: (count) => `Alle Stationen (${count})`,
    colStation: "Station",
    colRiver: "Gewässer",
    colLevel: "Pegel",
    trendStatus: {
      rising: "steigend",
      falling: "fallend",
      stable: "stabil",
      unknown: "unbekannt",
    },
    levelStatus: {
      near_low: "nahe Niedrigwasser",
      normal: "normal",
      near_high: "nahe Hochwasser",
      unknown: "unbekannt",
    },
    rangeStatus: {
      near_low: "nahe dem 90-Tage-Minimum",
      normal: "innerhalb des 90-Tage-Bereichs",
      near_high: "nahe dem 90-Tage-Maximum",
      unknown: "unbekannt",
    },
  },
  en: {
    locale: "en-GB",
    attributionText:
      "Map geometry from Natural Earth data (countries, populated places) and river data from OpenStreetMap contributors (ODbL).",
    loading: "Loading map and current readings ...",
    errorTitle: "Map data could not be loaded.",
    errorHint:
      "The map needs the geometry file and the Wasserspiegel API. Please try again in a moment.",
    retry: "Try again",
    empty:
      "There are no stations with coordinates for the map right now. Please try again later.",
    unavailable: "not available",
    riverUnknown: "River unknown",
    measured: "Measured",
    currentLevel: "Current level",
    change1d: "1-day change",
    trend: "Trend",
    referenceLevel: "Reference level",
    rangeStatusLabel: "90-day range",
    cardClose: "Close station card",
    mapAria: "Map of river levels in Germany",
    listSummary: (count) => `All stations (${count})`,
    colStation: "Station",
    colRiver: "River",
    colLevel: "Level",
    trendStatus: {
      rising: "rising",
      falling: "falling",
      stable: "stable",
      unknown: "unknown",
    },
    levelStatus: {
      near_low: "near low",
      normal: "normal",
      near_high: "near high",
      unknown: "unknown",
    },
    rangeStatus: {
      near_low: "near 90-day low",
      normal: "within 90-day range",
      near_high: "near 90-day high",
      unknown: "unknown",
    },
  },
};

export function stringsForLang(lang) {
  return String(lang || "").toLowerCase().startsWith("en")
    ? STRINGS.en
    : STRINGS.de;
}

export function translationsForDocument(doc) {
  return stringsForLang(doc?.documentElement?.lang);
}

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeTrendStatus(value) {
  return TREND_STATUSES.has(value) ? value : "unknown";
}

function normalizeLevelStatus(value) {
  return LEVEL_STATUSES.has(value) ? value : "unknown";
}

function normalizeLatest(latest) {
  if (!latest || typeof latest !== "object") return null;
  const value = finiteNumber(latest.value);
  const timestamp = nonEmptyString(latest.timestamp);
  if (value === null || !timestamp || !Number.isFinite(Date.parse(timestamp))) {
    return null;
  }
  return {
    value,
    unit: nonEmptyString(latest.unit) || "cm",
    timestamp,
  };
}

export function normalizeOverview(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.stations)) {
    return null;
  }

  const stations = [];
  const seenIds = new Set();
  for (const raw of payload.stations) {
    if (!raw || typeof raw !== "object") continue;
    const id = nonEmptyString(raw.id);
    const name = nonEmptyString(raw.name);
    const latitude = finiteNumber(raw.location?.latitude);
    const longitude = finiteNumber(raw.location?.longitude);
    if (!id || !name || latitude === null || longitude === null) continue;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    stations.push({
      id,
      name,
      water: typeof raw.water === "string" ? raw.water.trim() : "",
      latitude,
      longitude,
      latest: normalizeLatest(raw.latest),
      p1d: finiteNumber(raw.trend?.p1d),
      trendStatus: normalizeTrendStatus(raw.trend_status),
      levelStatus: normalizeLevelStatus(raw.level_status),
      rangeStatus: normalizeLevelStatus(raw.range_status),
    });
  }
  return stations;
}

export function normalizeGeometry(payload) {
  if (!payload || typeof payload !== "object") return null;
  const bbox = payload.bbox;
  if (!bbox || typeof bbox !== "object") return null;
  const minLon = finiteNumber(bbox.min_lon);
  const minLat = finiteNumber(bbox.min_lat);
  const maxLon = finiteNumber(bbox.max_lon);
  const maxLat = finiteNumber(bbox.max_lat);
  if (
    minLon === null ||
    minLat === null ||
    maxLon === null ||
    maxLat === null ||
    minLon >= maxLon ||
    minLat >= maxLat
  ) {
    return null;
  }
  if (
    !Array.isArray(payload.outline) ||
    !Array.isArray(payload.rivers) ||
    !Array.isArray(payload.cities)
  ) {
    return null;
  }
  const attribution = typeof payload.attribution === "string" ? payload.attribution : "";
  const generatedAt = typeof payload.generated_at === "string" ? payload.generated_at : "";
  return {
    attribution,
    generated_at: generatedAt,
    bbox: { min_lon: minLon, min_lat: minLat, max_lon: maxLon, max_lat: maxLat },
    outline: payload.outline,
    rivers: payload.rivers,
    cities: payload.cities,
  };
}

export function createProjection(bbox = DEFAULT_BBOX) {
  const cosMidLat = Math.cos(
    ((bbox.min_lat + bbox.max_lat) / 2) * (Math.PI / 180),
  );
  const worldWidth = (bbox.max_lon - bbox.min_lon) * cosMidLat;
  const worldHeight = bbox.max_lat - bbox.min_lat;
  return {
    bbox,
    cosMidLat,
    worldWidth,
    worldHeight,
    project(lon, lat) {
      return {
        x: (lon - bbox.min_lon) * cosMidLat,
        y: bbox.max_lat - lat,
      };
    },
    unproject(x, y) {
      return {
        lon: bbox.min_lon + x / cosMidLat,
        lat: bbox.max_lat - y,
      };
    },
  };
}

export function createViewport(projection) {
  return {
    zoom: MIN_ZOOM,
    centerX: projection.worldWidth / 2,
    centerY: projection.worldHeight / 2,
  };
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function clampViewport(viewport, projection) {
  const zoom = clampNumber(
    finiteNumber(viewport?.zoom) ?? MIN_ZOOM,
    MIN_ZOOM,
    MAX_ZOOM,
  );
  const halfWidth = projection.worldWidth / (2 * zoom);
  const halfHeight = projection.worldHeight / (2 * zoom);
  let centerX = finiteNumber(viewport?.centerX) ?? projection.worldWidth / 2;
  let centerY = finiteNumber(viewport?.centerY) ?? projection.worldHeight / 2;

  if (projection.worldWidth <= 2 * halfWidth) {
    centerX = projection.worldWidth / 2;
  } else {
    centerX = clampNumber(centerX, halfWidth, projection.worldWidth - halfWidth);
  }
  if (projection.worldHeight <= 2 * halfHeight) {
    centerY = projection.worldHeight / 2;
  } else {
    centerY = clampNumber(centerY, halfHeight, projection.worldHeight - halfHeight);
  }
  return { zoom, centerX, centerY };
}

export function setZoom(viewport, nextZoom, projection, anchor = null) {
  const current = clampViewport(viewport, projection);
  const zoom = clampNumber(
    finiteNumber(nextZoom) ?? current.zoom,
    MIN_ZOOM,
    MAX_ZOOM,
  );
  let centerX = current.centerX;
  let centerY = current.centerY;
  if (
    anchor &&
    Number.isFinite(anchor.x) &&
    Number.isFinite(anchor.y) &&
    zoom > 0
  ) {
    const ratio = current.zoom / zoom;
    centerX = anchor.x - (anchor.x - current.centerX) * ratio;
    centerY = anchor.y - (anchor.y - current.centerY) * ratio;
  }
  return clampViewport({ zoom, centerX, centerY }, projection);
}

export function panViewport(viewport, dxWorld, dyWorld, projection) {
  const current = clampViewport(viewport, projection);
  return clampViewport(
    {
      zoom: current.zoom,
      centerX: current.centerX + dxWorld,
      centerY: current.centerY + dyWorld,
    },
    projection,
  );
}

export function viewportBox(viewport, projection) {
  const current = clampViewport(viewport, projection);
  const width = projection.worldWidth / current.zoom;
  const height = projection.worldHeight / current.zoom;
  return {
    x: current.centerX - width / 2,
    y: current.centerY - height / 2,
    width,
    height,
  };
}

export function sortStations(stations) {
  return [...stations].sort((a, b) => {
    const riverOrder = (a.water || "").localeCompare(b.water || "", "de", {
      sensitivity: "base",
    });
    if (riverOrder !== 0) return riverOrder;
    const nameOrder = (a.name || "").localeCompare(b.name || "", "de", {
      sensitivity: "base",
    });
    if (nameOrder !== 0) return nameOrder;
    return (a.id || "").localeCompare(b.id || "");
  });
}

function formatNumber(value, locale, options = {}) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    ...options,
  }).format(value);
}

export function formatLevel(station, locale, unavailable) {
  if (!station?.latest) return unavailable;
  return `${formatNumber(station.latest.value, locale)} ${station.latest.unit}`;
}

export function formatDelta(value, locale, unavailable) {
  if (typeof value !== "number" || !Number.isFinite(value)) return unavailable;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: "always",
  }).format(value);
  return `${formatted} cm`;
}

export function formatDateTime(timestamp, locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(new Date(timestamp));
}

export function cardViewModel(station, locale, t) {
  return {
    name: station.name,
    water: station.water || t.riverUnknown,
    level: formatLevel(station, locale, t.unavailable),
    change: formatDelta(station.p1d, locale, t.unavailable),
    trend: t.trendStatus[station.trendStatus] || t.trendStatus.unknown,
    levelStatus: t.levelStatus[station.levelStatus] || t.levelStatus.unknown,
    rangeStatus: t.rangeStatus[station.rangeStatus] || t.rangeStatus.unknown,
    measured: station.latest
      ? `${t.measured}: ${formatDateTime(station.latest.timestamp, locale)}`
      : "",
  };
}

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Request failed with ${response.status}`);
  }
  return response.json();
}

export async function loadGeometry(fetchImpl = fetch) {
  const raw = await fetchJson("/map-data.json", fetchImpl);
  const geometry = normalizeGeometry(raw);
  if (!geometry) throw new Error("Invalid map geometry");
  return geometry;
}

export async function loadOverview(fetchImpl = fetch) {
  const raw = await fetchJson(OVERVIEW_URL, fetchImpl);
  const stations = normalizeOverview(raw);
  if (!stations) throw new Error("Invalid map overview");
  return stations;
}

export async function loadMapResources(fetchImpl = fetch) {
  const [geometry, stations] = await Promise.all([
    loadGeometry(fetchImpl),
    loadOverview(fetchImpl),
  ]);
  return { geometry, stations };
}

function element(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgElement(doc, tag, attributes = {}, text) {
  const node = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, String(value));
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function finitePoint(point) {
  return (
    Array.isArray(point) &&
    Number.isFinite(point[0]) &&
    Number.isFinite(point[1])
  );
}

function pathFromPoints(points, close = false) {
  const valid = points.filter(finitePoint);
  if (valid.length < 2) return "";
  const commands = valid.map(
    (point, index) => `${index === 0 ? "M" : "L"}${point[0]} ${point[1]}`,
  );
  return `${commands.join(" ")}${close ? " Z" : ""}`;
}

function drawBasemap(doc, svg, geometry, projection, labelSizes) {
  const outlineGroup = svgElement(doc, "g", { class: "map-outline" });
  for (const ring of geometry.outline) {
    if (!Array.isArray(ring)) continue;
    const valid = ring.filter(finitePoint);
    if (valid.length < 3) continue;
    const projected = valid.map(([lon, lat]) => {
      const point = projection.project(lon, lat);
      return [point.x, point.y];
    });
    outlineGroup.append(
      svgElement(doc, "path", {
        d: pathFromPoints(projected, true),
        class: "map-country",
      }),
    );
  }
  svg.append(outlineGroup);

  const riversGroup = svgElement(doc, "g", { class: "map-rivers" });
  const riverLabelsGroup = svgElement(doc, "g", {
    class: "map-river-labels",
    "aria-hidden": "true",
  });
  const riverFont = labelSizes.river;
  for (const river of geometry.rivers) {
    if (!river || !Array.isArray(river.lines)) continue;
    let longest = null;
    for (const line of river.lines) {
      if (!Array.isArray(line)) continue;
      const valid = line.filter(finitePoint);
      if (valid.length < 2) continue;
      if (!longest || valid.length > longest.length) longest = valid;
      const projected = valid.map(([lon, lat]) => {
        const point = projection.project(lon, lat);
        return [point.x, point.y];
      });
      riversGroup.append(
        svgElement(doc, "path", {
          d: pathFromPoints(projected),
          class: "map-river",
        }),
      );
    }
    if (longest && typeof river.name === "string" && river.name.trim()) {
      const mid = longest[Math.floor(longest.length / 2)];
      const point = projection.project(mid[0], mid[1]);
      riverLabelsGroup.append(
        svgElement(
          doc,
          "text",
          {
            x: point.x,
            y: point.y,
            class: "map-river-label",
            "font-size": riverFont,
          },
          river.name,
        ),
      );
    }
  }
  svg.append(riversGroup, riverLabelsGroup);

  const citiesGroup = svgElement(doc, "g", {
    class: "map-cities",
    "aria-hidden": "true",
  });
  const cityFont = labelSizes.city;
  const placedLabels = [];
  const cities = [...geometry.cities]
    .filter(
      (city) =>
        city &&
        typeof city.name === "string" &&
        Number.isFinite(city.latitude) &&
        Number.isFinite(city.longitude),
    )
    .sort((a, b) => (b.population || 0) - (a.population || 0));
  for (const city of cities) {
    const point = projection.project(city.longitude, city.latitude);
    citiesGroup.append(
      svgElement(doc, "circle", {
        cx: point.x,
        cy: point.y,
        r: 0.035,
        class: "map-city-dot",
      }),
    );
    const labelX = point.x + 0.08;
    const labelY = point.y - cityFont * 0.25;
    const width = city.name.length * cityFont * 0.56;
    const rect = {
      x: labelX,
      y: labelY - cityFont * 0.8,
      w: width,
      h: cityFont,
    };
    const overlaps = placedLabels.some(
      (other) =>
        rect.x < other.x + other.w &&
        rect.x + rect.w > other.x &&
        rect.y < other.y + other.h &&
        rect.y + rect.h > other.y,
    );
    if (overlaps) continue;
    placedLabels.push(rect);
    citiesGroup.append(
      svgElement(
        doc,
        "text",
        {
          x: labelX,
          y: point.y + cityFont * 0.1,
          class: "map-city-label",
          "font-size": cityFont,
        },
        city.name,
      ),
    );
  }
  svg.append(citiesGroup);
  return riverLabelsGroup;
}

function markerShape(doc, status) {
  const common = { class: "map-marker-shape" };
  if (status === "rising") {
    return svgElement(doc, "path", {
      ...common,
      d: "M0 -11 L10 8 L-10 8 Z",
      fill: "#c94f00",
    });
  }
  if (status === "falling") {
    return svgElement(doc, "path", {
      ...common,
      d: "M0 11 L-10 -8 L10 -8 Z",
      fill: "#0072b2",
    });
  }
  if (status === "stable") {
    return svgElement(doc, "circle", {
      ...common,
      cx: 0,
      cy: 0,
      r: 8.5,
      fill: "#007a5e",
    });
  }
  return svgElement(doc, "path", {
    ...common,
    d: "M0 -10 L10 0 L0 10 L-10 0 Z",
    fill: "#6b6b6b",
  });
}

function mountMap(doc, region, geometry, stations, t, handlers) {
  const projection = createProjection(geometry.bbox);
  let viewport = createViewport(projection);
  let selectedId = null;
  let drag = null;

  const svg = svgElement(doc, "svg", {
    class: "map-svg",
    role: "img",
    "aria-label": t.mapAria,
    preserveAspectRatio: "xMidYMid meet",
  });
  svg.setAttribute(
    "viewBox",
    (() => {
      const box = viewportBox(viewport, projection);
      return `${box.x} ${box.y} ${box.width} ${box.height}`;
    })(),
  );

  const regionWidth = region.clientWidth || 600;
  const regionHeight = region.clientHeight || 450;
  const initialPxPerWorld =
    Math.min(
      regionWidth / projection.worldWidth,
      regionHeight / projection.worldHeight,
    ) || 1;
  const labelSizes = {
    city: 11 / initialPxPerWorld,
    river: 10 / initialPxPerWorld,
  };
  const riverLabelsGroup = drawBasemap(doc, svg, geometry, projection, labelSizes);

  const markersGroup = svgElement(doc, "g", { class: "map-markers" });
  const markerElements = new Map();
  for (const station of stations) {
    const point = projection.project(station.longitude, station.latitude);
    const marker = svgElement(doc, "g", {
      class: "map-marker",
      "data-station-id": station.id,
    });
    marker.append(
      svgElement(doc, "circle", {
        cx: 0,
        cy: 0,
        r: 16,
        class: "map-marker-ring",
      }),
      markerShape(doc, station.trendStatus),
    );
    markersGroup.append(marker);
    markerElements.set(station.id, { element: marker, point, station });
  }
  svg.append(markersGroup);
  region.replaceChildren(svg);

  function clientToWorld(clientX, clientY) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const result = point.matrixTransform(ctm.inverse());
    return { x: result.x, y: result.y };
  }

  const MARKER_RADIUS_PX = 6;
  const MARKER_LOCAL_RADIUS = 10;

  function updateMarkerScale() {
    const ctm = svg.getScreenCTM();
    const pxPerWorld = ctm && ctm.a > 0 ? ctm.a : initialPxPerWorld;
    const scale = (MARKER_RADIUS_PX / MARKER_LOCAL_RADIUS) / pxPerWorld;
    for (const { element: marker, point } of markerElements.values()) {
      marker.setAttribute(
        "transform",
        `translate(${point.x} ${point.y}) scale(${scale})`,
      );
    }
  }

  function applyViewport() {
    const box = viewportBox(viewport, projection);
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
    riverLabelsGroup.style.display = viewport.zoom >= 2 ? "" : "none";
    updateMarkerScale();
    handlers.onViewportChange?.(viewport);
  }

  function setViewport(next) {
    viewport = clampViewport(next, projection);
    applyViewport();
  }

  function setSelection(id) {
    selectedId = id;
    for (const [stationId, { element: marker }] of markerElements) {
      const selected = stationId === id;
      marker.classList.toggle("is-selected", selected);
      if (selected) markersGroup.append(marker);
    }
  }

  function selectAt(clientX, clientY) {
    const ctm = svg.getScreenCTM();
    const world = clientToWorld(clientX, clientY);
    if (!ctm || !world || ctm.a <= 0) return;
    const hitRadius = 22 / ctm.a;
    let best = null;
    let bestDistance = hitRadius;
    for (const [stationId, entry] of markerElements) {
      if (!entry.station) continue;
      const dx = entry.point.x - world.x;
      const dy = entry.point.y - world.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = stationId;
      }
    }
    if (best) handlers.onSelect(best);
    else handlers.onClear();
  }

  svg.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!event.isPrimary) return;
    const ctm = svg.getScreenCTM();
    if (!ctm || ctm.a <= 0) return;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      centerX: viewport.centerX,
      centerY: viewport.centerY,
      scale: ctm.a,
      moved: false,
    };
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
  });

  svg.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dxPx = event.clientX - drag.startX;
    const dyPx = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dxPx, dyPx) > 4) drag.moved = true;
    if (!drag.moved) return;
    viewport = clampViewport(
      {
        zoom: viewport.zoom,
        centerX: drag.centerX - dxPx / drag.scale,
        centerY: drag.centerY - dyPx / drag.scale,
      },
      projection,
    );
    applyViewport();
  });

  function finishDrag(event, cancelled) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const wasTap = !drag.moved && !cancelled;
    drag = null;
    try {
      svg.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
    if (wasTap) selectAt(event.clientX, event.clientY);
  }

  svg.addEventListener("pointerup", (event) => finishDrag(event, false));
  svg.addEventListener("pointercancel", (event) => finishDrag(event, true));

  svg.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      drag = null;
      const anchor = clientToWorld(event.clientX, event.clientY);
      const factor = Math.exp(-event.deltaY * 0.0015);
      const nextZoom = clampNumber(
        viewport.zoom * factor,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      setViewport(setZoom(viewport, nextZoom, projection, anchor));
    },
    { passive: false },
  );

  let resizeObserver = null;
  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => updateMarkerScale());
    resizeObserver.observe(region);
  } else if (typeof window !== "undefined") {
    window.addEventListener("resize", updateMarkerScale);
  }

  applyViewport();

  return {
    zoomIn() {
      setViewport(setZoom(viewport, viewport.zoom * 1.5, projection));
    },
    zoomOut() {
      setViewport(setZoom(viewport, viewport.zoom / 1.5, projection));
    },
    reset() {
      setViewport(createViewport(projection));
    },
    setSelection,
    getSelectedId() {
      return selectedId;
    },
    destroy() {
      resizeObserver?.disconnect();
      if (typeof window !== "undefined" && !resizeObserver) {
        window.removeEventListener("resize", updateMarkerScale);
      }
    },
  };
}

function renderLoading(doc, region, t) {
  region.dataset.state = "loading";
  const status = element(doc, "p", "map-status", t.loading);
  status.dataset.mapState = "loading";
  status.setAttribute("role", "status");
  region.replaceChildren(status);
}

function renderError(doc, region, t, onRetry) {
  region.dataset.state = "error";
  const box = element(doc, "div", "map-error");
  box.dataset.mapState = "error";
  box.setAttribute("role", "alert");
  box.append(
    element(doc, "p", undefined, t.errorTitle),
    element(doc, "p", undefined, t.errorHint),
  );
  const button = element(doc, "button", "retry-button", t.retry);
  button.type = "button";
  button.addEventListener("click", () => onRetry());
  box.append(button);
  region.replaceChildren(box);
}

function renderEmpty(doc, region, t) {
  region.dataset.state = "empty";
  const status = element(doc, "p", "map-status map-empty", t.empty);
  status.dataset.mapState = "empty";
  region.replaceChildren(status);
}

function hideCard(card) {
  if (!card) return;
  card.hidden = true;
  card.replaceChildren();
}

function renderCard(doc, card, station, t, onClose) {
  if (!card) return;
  const view = cardViewModel(station, t.locale, t);
  const content = element(doc, "div", "map-card-content");

  const header = element(doc, "div", "map-card-header");
  const titleWrap = element(doc, "div");
  titleWrap.append(
    element(doc, "h3", "map-card-title", view.name),
    element(doc, "p", "map-card-water", view.water),
  );
  const close = element(doc, "button", "map-card-close");
  close.type = "button";
  close.setAttribute("aria-label", t.cardClose);
  close.textContent = "×";
  close.addEventListener("click", onClose);
  header.append(titleWrap, close);

  const reading = element(doc, "div", "map-card-reading");
  reading.append(element(doc, "span", "map-card-value", view.level));
  if (view.measured) {
    const measured = element(doc, "p", "map-card-time");
    const time = element(doc, "time", undefined, view.measured);
    time.dateTime = station.latest.timestamp;
    measured.append(time);
    reading.append(measured);
  }
  const caption = element(doc, "p", "map-card-caption", t.currentLevel);

  const details = element(doc, "dl", "map-card-details");
  for (const [label, value] of [
    [t.change1d, view.change],
    [t.trend, view.trend],
    [t.referenceLevel, view.levelStatus],
    [t.rangeStatusLabel, view.rangeStatus],
  ]) {
    const item = element(doc, "div");
    item.append(
      element(doc, "dt", undefined, label),
      element(doc, "dd", undefined, value),
    );
    details.append(item);
  }

  content.append(header, reading, caption, details);
  card.replaceChildren(content);
  card.hidden = false;
}

function buildStationList(doc, list, listBody, stations, t, onSelect) {
  if (!list || !listBody) return;
  const summary = list.querySelector("summary");
  if (summary) summary.textContent = t.listSummary(stations.length);
  const head = element(doc, "div", "station-list-head");
  head.setAttribute("aria-hidden", "true");
  head.append(
    element(doc, "span", undefined, t.colStation),
    element(doc, "span", undefined, t.colRiver),
    element(doc, "span", undefined, t.colLevel),
  );
  const rows = element(doc, "ul", "station-list-items");
  for (const station of sortStations(stations)) {
    const item = element(doc, "li");
    const button = element(doc, "button", "station-list-button");
    button.type = "button";
    button.dataset.stationId = station.id;
    const waterText = station.water || t.riverUnknown;
    const levelText = formatLevel(station, t.locale, t.unavailable);
    button.setAttribute(
      "aria-label",
      `${station.name}, ${waterText}, ${levelText}`,
    );
    button.append(
      element(doc, "span", "station-list-name", station.name),
      element(doc, "span", "station-list-water", waterText),
      element(doc, "span", "station-list-level", levelText),
    );
    button.addEventListener("click", () => onSelect(station.id));
    item.append(button);
    rows.append(item);
  }
  listBody.replaceChildren(head, rows);
  list.hidden = false;
}

export function init(doc = document, fetchImpl = fetch) {
  const region = doc.querySelector("[data-map-region]");
  if (!region) return;
  const t = translationsForDocument(doc);
  const card = doc.querySelector("[data-map-card]");
  const list = doc.querySelector("[data-station-list]");
  const listBody = doc.querySelector("[data-station-list-body]");
  const attribution = doc.querySelector("[data-map-attribution]");
  const zoomIn = doc.querySelector("[data-map-zoom-in]");
  const zoomOut = doc.querySelector("[data-map-zoom-out]");
  const reset = doc.querySelector("[data-map-reset]");
  const controls = [zoomIn, zoomOut, reset].filter(Boolean);
  let controller = null;
  let stationsById = new Map();
  let selectedId = null;
  let loadToken = 0;

  function setControlsEnabled(enabled) {
    for (const control of controls) control.disabled = !enabled;
  }

  function updateListSelection() {
    if (!listBody) return;
    for (const button of listBody.querySelectorAll("[data-station-id]")) {
      const selected = button.dataset.stationId === selectedId;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    }
  }

  function clearSelection() {
    selectedId = null;
    controller?.setSelection(null);
    hideCard(card);
    updateListSelection();
  }

  function selectStation(id) {
    const station = stationsById.get(id);
    if (!station) return;
    selectedId = id;
    controller?.setSelection(id);
    renderCard(doc, card, station, t, clearSelection);
    updateListSelection();
  }

  zoomIn?.addEventListener("click", () => controller?.zoomIn());
  zoomOut?.addEventListener("click", () => controller?.zoomOut());
  reset?.addEventListener("click", () => controller?.reset());

  async function runLoad() {
    const token = ++loadToken;
    controller?.destroy();
    controller = null;
    stationsById = new Map();
    selectedId = null;
    setControlsEnabled(false);
    hideCard(card);
    if (list) list.hidden = true;
    if (listBody) listBody.replaceChildren();
    if (attribution) attribution.textContent = "";
    renderLoading(doc, region, t);

    try {
      const { geometry, stations } = await loadMapResources(fetchImpl);
      if (token !== loadToken) return;

      if (attribution) {
        attribution.textContent = t.attributionText;
      }
      stationsById = new Map(stations.map((station) => [station.id, station]));

      if (stations.length === 0) {
        renderEmpty(doc, region, t);
        return;
      }

      region.dataset.state = "loaded";
      setControlsEnabled(true);
      controller = mountMap(doc, region, geometry, stations, t, {
        onSelect: selectStation,
        onClear: clearSelection,
        onViewportChange(viewport) {
          if (zoomIn) zoomIn.disabled = viewport.zoom >= MAX_ZOOM;
          if (zoomOut) zoomOut.disabled = viewport.zoom <= MIN_ZOOM;
        },
      });
      buildStationList(doc, list, listBody, stations, t, selectStation);
    } catch {
      if (token !== loadToken) return;
      renderError(doc, region, t, runLoad);
    }
  }

  return runLoad();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
}
