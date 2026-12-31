import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { STORE_LINKS } from "../site/config.js";
import {
  getStoreLinkState,
  STATIONS_API_URL,
  buildStationSearchUrl,
  shouldSearchStations,
  reduceStationSearchResults,
  initPreview,
} from "../site/main.js";
import {
  OVERVIEW_URL,
  MIN_ZOOM,
  MAX_ZOOM,
  normalizeOverview,
  normalizeGeometry,
  createProjection,
  createViewport,
  clampViewport,
  setZoom,
  panViewport,
  viewportBox,
  sortStations,
  formatLevel,
  formatDelta,
  cardViewModel,
  stringsForLang,
  loadMapResources,
  init,
} from "../site/map.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const pages = {
  de: {
    path: "site/index.html",
    lang: "de",
    canonical: "https://wasserspiegel.info/",
    switchHref: "/en/",
    switchLang: "en",
    mapHref: "/karte/",
    comingSoon: "Bald verfügbar",
  },
  en: {
    path: "site/en/index.html",
    lang: "en",
    canonical: "https://wasserspiegel.info/en/",
    switchHref: "/",
    switchLang: "de",
    mapHref: "/en/map/",
    comingSoon: "Coming soon",
  },
};
const mapPages = {
  de: {
    path: "site/karte/index.html",
    lang: "de",
    canonical: "https://wasserspiegel.info/karte/",
    switchHref: "/en/map/",
    switchLang: "en",
    landingHref: "/",
    loadingText: "Karte und aktuelle Werte werden geladen",
  },
  en: {
    path: "site/en/map/index.html",
    lang: "en",
    canonical: "https://wasserspiegel.info/en/map/",
    switchHref: "/karte/",
    switchLang: "de",
    landingHref: "/en/",
    loadingText: "Loading map and current readings",
  },
};

function read(relativePath) {
  return readFileSync(`${root}${relativePath}`, "utf8");
}

test("store link config exposes the three expected slots", () => {
  assert.deepEqual(Object.keys(STORE_LINKS).sort(), ["android", "sailfish", "trmnl"]);
});

test("valid HTTP and HTTPS store URLs become external links", () => {
  assert.deepEqual(
    getStoreLinkState("https://trmnl.com/recipes/wasserspiegel"),
    { kind: "link", href: "https://trmnl.com/recipes/wasserspiegel" },
  );
  assert.deepEqual(
    getStoreLinkState(" http://localhost:8080/store "),
    { kind: "link", href: "http://localhost:8080/store" },
  );
});

test("empty, placeholder, and invalid store URLs stay coming soon", () => {
  for (const value of [
    "",
    "   ",
    "TODO",
    "https://example.com/trmnl",
    "https://wasserspiegel.info/placeholder",
    "javascript:alert(1)",
    "ftp://example.com/app",
    "not a url",
    null,
  ]) {
    assert.deepEqual(getStoreLinkState(value), { kind: "coming-soon" });
  }
});

for (const [name, page] of Object.entries(pages)) {
  test(`${name} page has language, metadata, and alternate links`, () => {
    const html = read(page.path);

    assert.match(html, new RegExp(`<html lang="${page.lang}">`));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.match(html, new RegExp(`<link rel="canonical" href="${page.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`));
    assert.match(html, /<link rel="alternate" hreflang="de" href="https:\/\/wasserspiegel\.info\/">/);
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/wasserspiegel\.info\/en\/">/);
    assert.match(html, /<link rel="alternate" hreflang="x-default" href="https:\/\/wasserspiegel\.info\/">/);
    assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  });

  test(`${name} page has landmarks, one h1, and a language switch`, () => {
    const html = read(page.path);

    assert.match(html, /<header\b/);
    assert.match(html, /<main\b/);
    assert.match(html, /<footer\b/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, /<nav class="lang-switch"/);
    assert.match(html, new RegExp(`<a href="${page.switchHref}" hreflang="${page.switchLang}"`));
    assert.match(html, /<nav class="page-nav"/);
    assert.match(html, new RegExp(`<a href="${page.mapHref}">`));
  });

  test(`${name} page has honest coming-soon store slots`, () => {
    const html = read(page.path);
    const slots = [...html.matchAll(/<span[^>]*data-store-link="(trmnl|sailfish|android)"[^>]*>[\s\S]*?<\/span>/g)];

    assert.equal(slots.length, 3);
    for (const match of slots) {
      assert.match(match[0], new RegExp(page.comingSoon));
      assert.doesNotMatch(match[0], /<a\b/);
    }
  });

  test(`${name} page has a reserved preview region and no em dashes`, () => {
    const html = read(page.path);

    assert.match(html, /data-preview-region/);
    assert.match(html, /data-preview-state="loading"/);
    assert.doesNotMatch(html, /—/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:\/\//);
  });

  test(`${name} page links only to real destinations`, () => {
    const html = read(page.path);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

    for (const href of hrefs) {
      assert.match(href, /^(https?:\/\/|\/|#)/, `unexpected href: ${href}`);
      assert.doesNotMatch(href, /TODO|example\.com/i);
    }
  });
}

test("shared styles define the paper palette, focus, and reduced motion", () => {
  const css = read("site/styles.css");

  for (const token of ["--paper: #f3efe3", "--ink: #16201c", "--river: #0d5c70", "--rust: #a84324"]) {
    assert.match(css, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(css, /color-scheme: light/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /—/);
});

test("map styles define touch scrolling, card, legend, and station list", () => {
  const css = read("site/styles.css");

  assert.match(css, /touch-action:\s*pan-y/);
  assert.match(css, /\.map-card\b/);
  assert.match(css, /\.map-legend\b/);
  assert.match(css, /\.station-list-button\b/);
  assert.match(css, /\.map-control\b/);
  assert.match(css, /min-width:\s*44px/);
});

for (const [name, page] of Object.entries(mapPages)) {
  test(`${name} map page has language, metadata, and hreflang links`, () => {
    const html = read(page.path);

    assert.match(html, new RegExp(`<html lang="${page.lang}">`));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="${page.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`),
    );
    assert.match(html, /<link rel="alternate" hreflang="de" href="https:\/\/wasserspiegel\.info\/karte\/">/);
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/wasserspiegel\.info\/en\/map\/">/);
    assert.match(html, /<link rel="alternate" hreflang="x-default" href="https:\/\/wasserspiegel\.info\/karte\/">/);
    assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  });

  test(`${name} map page has landmarks, one h1, language switch, and landing link`, () => {
    const html = read(page.path);

    assert.match(html, /<header\b/);
    assert.match(html, /<main\b/);
    assert.match(html, /<footer\b/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, /<nav class="lang-switch"/);
    assert.match(
      html,
      new RegExp(`<a href="${page.switchHref}" hreflang="${page.switchLang}"`),
    );
    assert.match(html, /<nav class="page-nav"/);
    assert.match(
      html,
      new RegExp(`<nav class="page-nav"[^>]*>\\s*<a href="${page.landingHref.replace(/\//g, "\\/")}">`),
    );
  });

  test(`${name} map page has map regions, loading state, and no external assets`, () => {
    const html = read(page.path);

    assert.match(html, /data-map-region/);
    assert.match(html, /data-map-state="loading"/);
    assert.match(html, new RegExp(page.loadingText));
    assert.match(html, /data-map-card/);
    assert.match(html, /data-map-attribution/);
    assert.match(html, /data-station-list/);
    assert.match(html, /<script type="module" src="\/map\.js"><\/script>/);
    assert.doesNotMatch(html, /—/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:\/\//);
    assert.doesNotMatch(html, /24\s*h/i);
  });

  test(`${name} map page links only to real destinations`, () => {
    const html = read(page.path);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

    for (const href of hrefs) {
      assert.match(href, /^(https?:\/\/|\/|#)/, `unexpected href: ${href}`);
      assert.doesNotMatch(href, /TODO|example\.com/i);
    }
  });
}

test("bundled map geometry has the expected shape and retained attribution", () => {
  const geometry = JSON.parse(read("site/map-data.json"));

  assert.deepEqual(Object.keys(geometry).sort(), [
    "attribution",
    "bbox",
    "cities",
    "generated_at",
    "outline",
    "rivers",
  ]);
  assert.deepEqual(geometry.bbox, {
    min_lon: 5.65,
    min_lat: 47.1,
    max_lon: 15.2,
    max_lat: 55.15,
  });
  assert.equal("stations" in geometry, false);
  assert.ok(Array.isArray(geometry.outline) && geometry.outline.length > 0);
  assert.ok(Array.isArray(geometry.rivers) && geometry.rivers.length > 0);
  assert.ok(Array.isArray(geometry.cities) && geometry.cities.length > 0);
  assert.equal(typeof geometry.generated_at, "string");
  assert.match(geometry.attribution, /Natural Earth/);
  assert.match(geometry.attribution, /OpenStreetMap/);
  assert.doesNotMatch(geometry.attribution, /PEGELONLINE/);
});

test("map translations are complete per language and avoid the 24 h legend wording", () => {
  const de = stringsForLang("de");
  const en = stringsForLang("en-GB");

  assert.equal(de.locale, "de-DE");
  assert.equal(en.locale, "en-GB");
  assert.equal(de.trendStatus.rising, "steigend");
  assert.equal(en.trendStatus.rising, "rising");
  assert.equal(de.levelStatus.near_high, "nahe Hochwasser");
  assert.equal(en.rangeStatus.near_low, "near 90-day low");
  for (const strings of [de, en]) {
    const serialized = JSON.stringify(strings);
    assert.doesNotMatch(serialized, /24\s*h/i);
    for (const key of [
      "loading",
      "errorTitle",
      "errorHint",
      "retry",
      "empty",
      "unavailable",
      "riverUnknown",
      "measured",
      "currentLevel",
      "change1d",
      "trend",
      "referenceLevel",
      "rangeStatusLabel",
      "cardClose",
      "mapAria",
      "attributionText",
      "colStation",
      "colRiver",
      "colLevel",
    ]) {
      assert.equal(typeof strings[key], "string", key);
      assert.ok(strings[key].length > 0, key);
    }
  }
});

test("normalizeOverview keeps usable stations and normalizes optional fields", () => {
  const payload = {
    stations: [
      {
        id: "rhein-mannheim",
        name: " MANNHEIM ",
        water: " RHEIN ",
        location: { latitude: 49.48, longitude: 8.45 },
        latest: { value: 211, unit: "", timestamp: "2026-12-25T08:00:00Z" },
        trend: { p1d: 6.5 },
        trend_status: "rising",
        level_status: "normal",
        range_status: "near_high",
      },
      {
        id: "rhein-mannheim",
        name: "DUPLICATE",
        water: "RHEIN",
        location: { latitude: 49.48, longitude: 8.45 },
      },
      {
        id: "no-coords",
        name: "NO COORDS",
        water: "ELBE",
        location: { latitude: null, longitude: 9 },
      },
      {
        id: "",
        name: "NO ID",
        water: "WESER",
        location: { latitude: 52, longitude: 9 },
      },
      {
        id: "bad-optional",
        name: "BAD OPTIONAL",
        water: "DONAU",
        location: { latitude: 48, longitude: 11 },
        latest: { value: null, timestamp: "not-a-time" },
        trend: { p1d: "fast" },
        trend_status: "bogus",
        level_status: "unexpected",
        range_status: "",
      },
    ],
  };

  const stations = normalizeOverview(payload);
  assert.equal(stations.length, 2);
  assert.deepEqual(stations[0], {
    id: "rhein-mannheim",
    name: "MANNHEIM",
    water: "RHEIN",
    latitude: 49.48,
    longitude: 8.45,
    latest: { value: 211, unit: "cm", timestamp: "2026-12-25T08:00:00Z" },
    p1d: 6.5,
    trendStatus: "rising",
    levelStatus: "normal",
    rangeStatus: "near_high",
  });
  assert.deepEqual(stations[1], {
    id: "bad-optional",
    name: "BAD OPTIONAL",
    water: "DONAU",
    latitude: 48,
    longitude: 11,
    latest: null,
    p1d: null,
    trendStatus: "unknown",
    levelStatus: "unknown",
    rangeStatus: "unknown",
  });
});

test("normalizeOverview rejects malformed top-level payloads and understands empty lists", () => {
  for (const value of [null, undefined, {}, [], { stations: "nope" }, { stations: {} }]) {
    assert.equal(normalizeOverview(value), null);
  }
  assert.deepEqual(normalizeOverview({ stations: [] }), []);
  assert.deepEqual(
    normalizeOverview({ stations: [{ id: "x", name: "X" }] }),
    [],
  );
});

test("normalizeGeometry validates shape and bbox", () => {
  const valid = {
    attribution: "Natural Earth and OpenStreetMap contributors, ODbL.",
    generated_at: "2026-12-25",
    bbox: { min_lon: 5.65, min_lat: 47.1, max_lon: 15.2, max_lat: 55.15 },
    outline: [[[8, 50], [9, 50], [9, 51], [8, 50]]],
    rivers: [{ name: "Rhein", lines: [[[8, 50], [8.5, 50.5]]] }],
    cities: [{ name: "Berlin", latitude: 52.5, longitude: 13.4 }],
  };
  const normalized = normalizeGeometry(valid);
  assert.deepEqual(normalized.bbox, valid.bbox);
  assert.equal(normalized.attribution, valid.attribution);

  for (const invalid of [
    null,
    { ...valid, bbox: null },
    { ...valid, bbox: { ...valid.bbox, min_lon: 20 } },
    { ...valid, outline: "nope" },
    { ...valid, rivers: null },
    { ...valid, cities: {} },
  ]) {
    assert.equal(normalizeGeometry(invalid), null);
  }
});

test("projection round-trips coordinates and maps the bbox corners", () => {
  const projection = createProjection();
  const minCorner = projection.project(5.65, 47.1);
  const maxCorner = projection.project(15.2, 55.15);

  assert.ok(Math.abs(minCorner.x) < 1e-9);
  assert.ok(Math.abs(minCorner.y - projection.worldHeight) < 1e-9);
  assert.ok(Math.abs(maxCorner.x - projection.worldWidth) < 1e-9);
  assert.ok(Math.abs(maxCorner.y) < 1e-9);
  const roundTrip = projection.unproject(
    projection.project(9.2, 49.5).x,
    projection.project(9.2, 49.5).y,
  );
  assert.ok(Math.abs(roundTrip.lon - 9.2) < 1e-9);
  assert.ok(Math.abs(roundTrip.lat - 49.5) < 1e-9);
});

test("viewport helpers bound zoom and pan within the Germany extent", () => {
  const projection = createProjection();
  const initial = createViewport(projection);
  assert.equal(initial.zoom, MIN_ZOOM);
  const initialBox = viewportBox(initial, projection);
  assert.ok(Math.abs(initialBox.x) < 1e-9);
  assert.ok(Math.abs(initialBox.y) < 1e-9);
  assert.ok(Math.abs(initialBox.width - projection.worldWidth) < 1e-9);
  assert.ok(Math.abs(initialBox.height - projection.worldHeight) < 1e-9);

  assert.equal(clampViewport({ ...initial, zoom: 0.2 }, projection).zoom, MIN_ZOOM);
  assert.equal(clampViewport({ ...initial, zoom: 99 }, projection).zoom, MAX_ZOOM);

  const zoomed = setZoom(initial, 2, projection);
  const anchor = { x: initial.centerX + 0.5, y: initial.centerY };
  const anchored = setZoom(zoomed, 4, projection, anchor);
  assert.ok(
    Math.abs(anchored.centerX - (initial.centerX + 0.25)) < 1e-9,
    "anchor stays fixed while zooming",
  );

  const panned = panViewport(zoomed, 999, 999, projection);
  const pannedBox = viewportBox(panned, projection);
  assert.ok(pannedBox.x >= 0);
  assert.ok(pannedBox.y >= 0);
  assert.ok(pannedBox.x + pannedBox.width <= projection.worldWidth + 1e-9);
  assert.ok(pannedBox.y + pannedBox.height <= projection.worldHeight + 1e-9);
});

test("sortStations orders by river then station name without mutating input", () => {
  const input = [
    { id: "c", name: "ZWEITE", water: "RHEIN" },
    { id: "a", name: "ALPHA", water: "ELBE" },
    { id: "b", name: "ERSTE", water: "RHEIN" },
  ];
  const copy = [...input];
  assert.deepEqual(
    sortStations(input).map((station) => station.id),
    ["a", "b", "c"],
  );
  assert.deepEqual(input, copy);
});

test("formatting helpers and card view model localize values and missing data", () => {
  const de = stringsForLang("de");
  const en = stringsForLang("en-US");
  const station = {
    id: "rhein-mannheim",
    name: "MANNHEIM",
    water: "",
    latitude: 49.48,
    longitude: 8.45,
    latest: { value: 202.5, unit: "cm", timestamp: "2026-12-31T13:00:00Z" },
    p1d: -5.04,
    trendStatus: "falling",
    levelStatus: "near_high",
    rangeStatus: "unknown",
  };
  assert.equal(formatLevel(station, "de-DE", "n/a"), "202,5 cm");
  assert.equal(formatLevel(station, "en-US", "n/a"), "202.5 cm");
  assert.equal(formatLevel({ ...station, latest: null }, "de-DE", "nicht verfügbar"), "nicht verfügbar");
  assert.equal(formatDelta(-5.04, "de-DE", "n/a"), "-5,0 cm");
  assert.equal(formatDelta(null, "de-DE", "n/a"), "n/a");

  const deView = cardViewModel(station, de.locale, de);
  assert.equal(deView.water, "Gewässer unbekannt");
  assert.equal(deView.trend, "fallend");
  assert.equal(deView.levelStatus, "nahe Hochwasser");
  assert.equal(deView.rangeStatus, "unbekannt");
  assert.match(deView.measured, /^Gemessen: /);

  const enView = cardViewModel(
    { ...station, latest: null, p1d: null, trendStatus: "unknown", levelStatus: "unknown", rangeStatus: "unknown" },
    en.locale,
    en,
  );
  assert.equal(enView.level, "not available");
  assert.equal(enView.change, "not available");
  assert.equal(enView.trend, "unknown");
  assert.equal(enView.levelStatus, "unknown");
  assert.equal(enView.measured, "");
});

function jsonResponse(body, status = 200) {
  return new Response(
    typeof body === "string" ? body : JSON.stringify(body),
    { status, headers: { "content-type": "application/json" } },
  );
}

const validGeometryBody = {
  attribution: "Natural Earth and OpenStreetMap contributors, ODbL.",
  generated_at: "2026-12-25",
  bbox: { min_lon: 5.65, min_lat: 47.1, max_lon: 15.2, max_lat: 55.15 },
  outline: [[[8, 50], [9, 50], [9, 51], [8, 50]]],
  rivers: [],
  cities: [],
};
const validOverviewBody = {
  generated_at: "2026-12-31T13:30:42Z",
  period: "P90D",
  unit: "cm",
  stations: [
    {
      id: "rhein-mannheim",
      name: "MANNHEIM",
      water: "RHEIN",
      location: { latitude: 49.48, longitude: 8.45 },
      latest: { value: 202, unit: "cm", timestamp: "2026-12-31T13:00:00Z" },
      trend: { p1d: -5.04 },
      trend_status: "falling",
      level_status: "normal",
      range_status: "normal",
    },
  ],
};

test("loadMapResources reports HTTP, parse, and geometry failures and supports retry", async () => {
  await assert.rejects(
    () =>
      loadMapResources(async (url) => {
        if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
        return jsonResponse({ error: "nope" }, 500);
      }),
    /Request failed with 500/,
  );

  await assert.rejects(
    () => loadMapResources(async (url) => {
      if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
      return { ok: true, json: async () => { throw new SyntaxError("bad json"); } };
    }),
    SyntaxError,
  );

  await assert.rejects(
    () => loadMapResources(async (url) => {
      if (String(url).includes("map-data.json")) return jsonResponse({});
      return jsonResponse(validOverviewBody);
    }),
    /Invalid map geometry/,
  );

  const emptyStations = await loadMapResources(async (url) => {
    if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
    return jsonResponse({ stations: [{ id: "no-coords", name: "NO COORDS" }] });
  });
  assert.deepEqual(emptyStations.stations, []);

  let attempts = 0;
  const retry = async (url) => {
    if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
    attempts += 1;
    return attempts === 1
      ? jsonResponse({ error: "down" }, 502)
      : jsonResponse(validOverviewBody);
  };
  await assert.rejects(() => loadMapResources(retry), /Request failed with 502/);
  const recovered = await loadMapResources(retry);
  assert.equal(recovered.stations.length, 1);
  assert.equal(String(recovered.stations[0].id), "rhein-mannheim");
  assert.equal(attempts, 2);
});

test("loadMapResources requests the fixed overview URL", async () => {
  let requested = [];
  await loadMapResources(async (url) => {
    requested.push(String(url));
    if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
    return jsonResponse(validOverviewBody);
  });
  assert.deepEqual(requested.sort(), ["/map-data.json", OVERVIEW_URL].sort());
});

function fakeElement(doc, tag) {
  const listeners = new Map();
  const node = {
    tagName: tag,
    ownerDocument: doc,
    children: [],
    dataset: {},
    style: {},
    attributes: {},
    className: "",
    textContent: "",
    hidden: false,
    disabled: false,
    type: "",
    classList: {
      toggle() {},
      add() {},
      remove() {},
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
    removeEventListener() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    getScreenCTM() {
      return { a: 1 };
    },
    createSVGPoint() {
      return { x: 0, y: 0, matrixTransform: () => ({ x: 0, y: 0 }) };
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    _listeners: listeners,
  };
  return node;
}

function fakeDocument(lang) {
  const selectors = [
    "[data-map-region]",
    "[data-map-card]",
    "[data-station-list]",
    "[data-station-list-body]",
    "[data-map-attribution]",
    "[data-map-zoom-in]",
    "[data-map-zoom-out]",
    "[data-map-reset]",
  ];
  const elements = new Map();
  const doc = {
    documentElement: { lang },
    createElement(tag) {
      return fakeElement(doc, tag);
    },
    createElementNS(_ns, tag) {
      return fakeElement(doc, tag);
    },
    querySelector(selector) {
      return elements.get(selector) || null;
    },
  };
  for (const selector of selectors) {
    elements.set(selector, fakeElement(doc, "div"));
  }
  const details = elements.get("[data-station-list]");
  const summary = fakeElement(doc, "summary");
  details.children.push(summary);
  details.querySelector = (selector) => (selector === "summary" ? summary : null);
  return { doc, elements, summary };
}

function findNodeByClass(node, className) {
  if (node.className === className) return node;
  for (const child of node.children || []) {
    const found = findNodeByClass(child, className);
    if (found) return found;
  }
  return null;
}

test("init shows error state on failure and retry button reloads resources", async () => {
  const { doc, elements } = fakeDocument("de");
  const region = elements.get("[data-map-region]");
  let overviewAttempts = 0;
  const fetchImpl = async (url) => {
    if (String(url).includes("map-data.json")) return jsonResponse(validGeometryBody);
    overviewAttempts += 1;
    return overviewAttempts === 1
      ? jsonResponse({ error: "down" }, 500)
      : jsonResponse(validOverviewBody);
  };

  await init(doc, fetchImpl);
  assert.equal(region.dataset.state, "error");
  const retryButton = findNodeByClass(region, "retry-button");
  assert.ok(retryButton, "retry button is rendered");
  assert.equal(retryButton.textContent, "Erneut versuchen");

  const clickHandlers = retryButton._listeners.get("click");
  assert.ok(clickHandlers && clickHandlers.length === 1);
  await clickHandlers[0]();

  assert.equal(overviewAttempts, 2);
  assert.equal(region.dataset.state, "loaded");
  assert.equal(elements.get("[data-map-card]").hidden, true);
  assert.ok(region.children[0].tagName === "svg");
  assert.equal(elements.get("[data-station-list]").hidden, false);
  assert.match(
    elements.get("[data-station-list]").querySelector("summary").textContent,
    /Alle Stationen \(1\)/,
  );
  const listBody = elements.get("[data-station-list-body]");
  assert.equal(listBody.children[0].tagName, "div");
  assert.ok(listBody.children[1].children.length === 1);
});

for (const [name, page] of Object.entries(pages)) {
  test(`${name} page has a localized preview station search combobox`, () => {
    const html = read(page.path);

    assert.match(html, /data-station-search-wrap/);
    assert.match(html, /<label class="visually-hidden" for="station-search">[^<]+<\/label>/);
    assert.match(html, /id="station-search"[^>]*role="combobox"/);
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /aria-controls="station-search-list"/);
    assert.match(html, /aria-autocomplete="list"/);
    assert.match(html, /id="station-search-list"[^>]*role="listbox"/);
    assert.match(html, /role="status" aria-live="polite"/);
    assert.match(html, /data-station-search-status/);
    assert.doesNotMatch(html, /Rhein bei Mannheim|Rhine near Mannheim/);
  });
}

test("station search helpers build URLs, gate short queries, and reduce results", () => {
  assert.equal(shouldSearchStations(""), false);
  assert.equal(shouldSearchStations("   "), false);
  assert.equal(shouldSearchStations("a"), false);
  assert.equal(shouldSearchStations(" ab "), true);
  assert.equal(shouldSearchStations("köln"), true);

  const url = new URL(buildStationSearchUrl("  köln "));
  assert.equal(`${url.origin}${url.pathname}`, STATIONS_API_URL);
  assert.equal(url.searchParams.get("collectable"), "true");
  assert.equal(url.searchParams.get("q"), "köln");
  assert.equal(url.searchParams.get("limit"), "20");

  assert.deepEqual(
    reduceStationSearchResults({
      stations: [
        { id: "rhein-koln", name: "KÖLN", water: "RHEIN", location: { km: 688 } },
        { id: "ostsee-prerow", name: "PREROW", water: "OSTSEE", location: { km: null } },
        { id: "", name: "NOPE", water: "RHEIN" },
        { id: "RHEIN-KOLN", name: "NOPE", water: "RHEIN" },
        { id: "no-water", name: "NOPE" },
        null,
        { id: "ok", name: " OK ", water: " W " },
      ],
    }),
    [
      { id: "rhein-koln", name: "KÖLN", water: "RHEIN", km: 688 },
      { id: "ostsee-prerow", name: "PREROW", water: "OSTSEE", km: null },
      { id: "ok", name: "OK", water: "W", km: null },
    ],
  );
  for (const invalid of [null, undefined, {}, { stations: "nope" }]) {
    assert.equal(reduceStationSearchResults(invalid), null);
  }
});

test("preview search styles cover focus, active option, wrapping, and 320px layout", () => {
  const css = read("site/styles.css");

  assert.match(css, /\.preview-search-input\b/);
  assert.match(css, /\.preview-search-results\b/);
  assert.match(css, /\.preview-search-option\.is-active/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(
    css,
    /@media \(max-width: 480px\)[\s\S]*\.preview-search\s*\{[\s\S]*flex-basis:\s*100%/,
  );
});

test("landing page README documents station search, nullable km, wildcard route, and preview caveat", () => {
  const readme = read("site/README.md");

  assert.match(readme, /station=<slug>/);
  assert.match(readme, /km/i);
  assert.match(readme, /\/api\/preview\*/);
  assert.match(readme, /Pages preview/i);
});

function previewNode(doc, tag) {
  const listeners = new Map();
  const node = {
    tagName: tag,
    ownerDocument: doc,
    children: [],
    attributes: {},
    dataset: {},
    style: {},
    className: "",
    textContent: "",
    value: "",
    id: "",
    hidden: false,
    disabled: false,
    type: "",
    classList: {
      tokens: new Set(),
      toggle(name, force) {
        const on = force === undefined ? !this.tokens.has(name) : Boolean(force);
        if (on) this.tokens.add(name);
        else this.tokens.delete(name);
        return on;
      },
      add(name) {
        this.tokens.add(name);
      },
      remove(name) {
        this.tokens.delete(name);
      },
      contains(name) {
        return this.tokens.has(name);
      },
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if (name === "id") this.id = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    addEventListener(type, handler) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(handler);
    },
    removeEventListener() {},
    dispatch(type, event = {}) {
      for (const handler of listeners.get(type) || []) {
        handler({ type, target: this, preventDefault() {}, ...event });
      }
    },
    contains(other) {
      if (other === this) return true;
      return this.children.some(
        (child) => child && typeof child === "object" && (child === other || child.contains?.(other)),
      );
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    _listeners: listeners,
  };
  Object.defineProperty(node, "firstElementChild", {
    get() {
      return this.children[0] || null;
    },
  });
  return node;
}

function fakePreviewDocument(lang = "de") {
  const selectors = [
    "[data-preview-region]",
    "[data-station-search]",
    "[data-station-search-results]",
    "[data-station-search-status]",
    "[data-station-search-wrap]",
  ];
  const elements = new Map();
  const docListeners = new Map();
  const doc = {
    documentElement: { lang },
    createElement(tag) {
      return previewNode(doc, tag);
    },
    createElementNS(_ns, tag) {
      return previewNode(doc, tag);
    },
    querySelector(selector) {
      return elements.get(selector) || null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener(type, handler) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(handler);
    },
    dispatch(type, event = {}) {
      for (const handler of docListeners.get(type) || []) {
        handler({ type, target: null, preventDefault() {}, ...event });
      }
    },
  };
  for (const selector of selectors) {
    elements.set(selector, previewNode(doc, selector === "[data-station-search]" ? "input" : "div"));
  }
  return {
    doc,
    elements,
    region: elements.get("[data-preview-region]"),
    input: elements.get("[data-station-search]"),
    list: elements.get("[data-station-search-results]"),
    status: elements.get("[data-station-search-status]"),
    wrap: elements.get("[data-station-search-wrap]"),
  };
}

function previewPayload({
  name = "MANNHEIM",
  water = "RHEIN",
  km = 424.7,
  latest = { value: 211, unit: "cm", timestamp: "2026-12-20T16:00:00Z" },
} = {}) {
  return {
    station: { name, water, km },
    latest,
    trend: { p1d: -10.8, p3d: -28.9 },
    observations: latest
      ? [
        { timestamp: "2026-12-19T16:00:00Z", value: 220 },
        { timestamp: "2026-12-20T16:00:00Z", value: 211 },
      ]
      : [],
  };
}

function searchPayload(stations) {
  return { stations, pagination: { limit: 20, offset: 0, total: stations.length } };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushAsync() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("initPreview loads the default station preview without a station parameter", async () => {
  const { doc, region } = fakePreviewDocument("de");
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(String(url));
    return jsonResponse(previewPayload());
  };

  initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();

  assert.deepEqual(requests, ["/api/preview"]);
  assert.equal(region.dataset.state, "loaded");
  assert.equal(findNodeByClass(region, "preview-name").textContent, "MANNHEIM");
  assert.match(findNodeByClass(region, "preview-meta").textContent, /424,7 km ab Quelle/);
});

test("station search lists results, omits missing km, and selects with keyboard", async () => {
  const { doc, region, input, list, status } = fakePreviewDocument("de");
  const requests = [];
  const fetchImpl = async (url) => {
    const target = String(url);
    requests.push(target);
    if (target === "/api/preview") return jsonResponse(previewPayload());
    if (target.startsWith(STATIONS_API_URL)) {
      return jsonResponse(
        searchPayload([
          { id: "rhein-koln", name: "KÖLN", water: "RHEIN", location: { km: 688 } },
          { id: "ostsee-prerow", name: "PREROW", water: "OSTSEE", location: { km: null } },
        ]),
      );
    }
    if (target === "/api/preview?station=rhein-koln") {
      return jsonResponse(previewPayload({ name: "KÖLN", water: "RHEIN", km: 688 }));
    }
    if (target === "/api/preview?station=ostsee-prerow") {
      return jsonResponse(previewPayload({ name: "PREROW", water: "OSTSEE", km: null }));
    }
    return jsonResponse({ error: "unexpected" }, 500);
  };

  const controller = initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();

  input.value = "köln";
  input.dispatch("input");
  await flushAsync();

  const searchRequest = new URL(requests.at(-1));
  assert.equal(`${searchRequest.origin}${searchRequest.pathname}`, STATIONS_API_URL);
  assert.equal(searchRequest.searchParams.get("q"), "köln");
  assert.equal(searchRequest.searchParams.get("collectable"), "true");
  assert.equal(searchRequest.searchParams.get("limit"), "20");
  assert.equal(list.hidden, false);
  assert.equal(list.children.length, 2);
  assert.equal(list.children[0].children[0].textContent, "KÖLN");
  assert.match(list.children[0].children[1].textContent, /RHEIN · 688/);
  assert.equal(list.children[1].children[0].textContent, "PREROW");
  assert.equal(list.children[1].children[1].textContent, "OSTSEE");
  assert.doesNotMatch(list.children[1].children[1].textContent, /km/);

  input.dispatch("keydown", { key: "ArrowDown" });
  assert.equal(input.attributes["aria-activedescendant"], "station-search-option-0");
  assert.equal(list.children[0].attributes["aria-selected"], "true");
  input.dispatch("keydown", { key: "ArrowDown" });
  assert.equal(input.attributes["aria-activedescendant"], "station-search-option-1");
  input.dispatch("keydown", { key: "ArrowUp" });
  assert.equal(input.attributes["aria-activedescendant"], "station-search-option-0");
  input.dispatch("keydown", { key: "Enter" });
  await flushAsync();

  assert.match(input.value, /KÖLN/);
  assert.equal(list.hidden, true);
  assert.equal(status.textContent, "");
  assert.equal(region.dataset.state, "loaded");
  assert.equal(findNodeByClass(region, "preview-name").textContent, "KÖLN");
  assert.ok(requests.includes("/api/preview?station=rhein-koln"));

  await controller.selectStation({ id: "ostsee-prerow", name: "PREROW", water: "OSTSEE", km: null });
  await flushAsync();
  assert.equal(findNodeByClass(region, "preview-name").textContent, "PREROW");
  assert.equal(findNodeByClass(region, "preview-meta"), null);
});

test("station search handles short queries, no matches, errors, and English copy", async () => {
  const { doc, region, input, list, status } = fakePreviewDocument("en");
  const requests = [];
  let searchMode = "empty";
  const fetchImpl = async (url) => {
    const target = String(url);
    requests.push(target);
    if (target === "/api/preview") return jsonResponse(previewPayload());
    if (searchMode === "error") return jsonResponse({ error: "down" }, 500);
    if (searchMode === "invalid") return jsonResponse({ stations: null });
    return jsonResponse(searchPayload([]));
  };

  initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();
  const initialPreviewFetches = requests.length;

  input.value = "a";
  input.dispatch("input");
  await flushAsync();
  assert.equal(requests.length, initialPreviewFetches);
  assert.equal(list.hidden, true);
  assert.equal(input.attributes["aria-expanded"], "false");

  input.value = "zzz";
  input.dispatch("input");
  await flushAsync();
  assert.equal(status.textContent, "No matching stations found.");
  assert.equal(list.hidden, true);
  assert.equal(region.dataset.state, "loaded");

  searchMode = "error";
  input.value = "berlin";
  input.dispatch("input");
  await flushAsync();
  assert.equal(status.textContent, "Station search failed. Please try again.");
  assert.equal(region.dataset.state, "loaded");

  searchMode = "invalid";
  input.value = "hamburg";
  input.dispatch("input");
  await flushAsync();
  assert.equal(status.textContent, "Station search failed. Please try again.");
  assert.equal(region.dataset.state, "loaded");
});

test("stale searches, Escape, focusout, and outside pointerdown do not reopen results", async () => {
  const { doc, input, list, status, wrap } = fakePreviewDocument("de");
  const pendingSearches = new Map();
  const fetchImpl = async (url) => {
    const target = String(url);
    if (target === "/api/preview") return jsonResponse(previewPayload());
    const query = new URL(target).searchParams.get("q");
    const entry = deferred();
    pendingSearches.set(query, entry);
    return entry.promise;
  };

  initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();

  input.value = "köln";
  input.dispatch("input");
  input.value = "berlin";
  input.dispatch("input");
  pendingSearches.get("köln").resolve(
    jsonResponse(searchPayload([{ id: "rhein-koln", name: "KÖLN", water: "RHEIN", location: { km: 688 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, true);
  assert.doesNotMatch(list.children[0]?.textContent ?? "", /KÖLN/);

  pendingSearches.get("berlin").resolve(
    jsonResponse(searchPayload([{ id: "spree-berlin", name: "BERLIN", water: "SPREE", location: { km: 10 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, false);
  assert.equal(list.children[0].children[0].textContent, "BERLIN");

  input.value = "hamburg";
  input.dispatch("input");
  input.dispatch("keydown", { key: "Escape" });
  assert.equal(list.hidden, true);
  assert.equal(status.textContent, "");
  pendingSearches.get("hamburg").resolve(
    jsonResponse(searchPayload([{ id: "elbe-hamburg", name: "HAMBURG", water: "ELBE", location: { km: 100 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, true);
  assert.equal(input.attributes["aria-expanded"], "false");

  input.value = "munich";
  input.dispatch("input");
  wrap.dispatch("focusout", { relatedTarget: null });
  pendingSearches.get("munich").resolve(
    jsonResponse(searchPayload([{ id: "isar-munich", name: "MÜNCHEN", water: "ISAR", location: { km: 5 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, true);

  input.value = "dresden";
  input.dispatch("input");
  doc.dispatch("pointerdown", { target: previewNode(doc, "div") });
  pendingSearches.get("dresden").resolve(
    jsonResponse(searchPayload([{ id: "elbe-dresden", name: "DRESDEN", water: "ELBE", location: { km: 10 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, true);

  input.value = "bonn";
  input.dispatch("input");
  wrap.dispatch("pointerdown");
  wrap.dispatch("focusout", { relatedTarget: null });
  doc.dispatch("pointercancel");
  wrap.dispatch("focusout", { relatedTarget: null });
  pendingSearches.get("bonn").resolve(
    jsonResponse(searchPayload([{ id: "rhein-bonn", name: "BONN", water: "RHEIN", location: { km: 650 } }])),
  );
  await flushAsync();
  assert.equal(list.hidden, true);
  assert.equal(status.textContent, "");
});

test("preview retry keeps the selected station and empty responses render empty state", async () => {
  const { doc, region, input } = fakePreviewDocument("de");
  const requests = [];
  let kolnAttempts = 0;
  const fetchImpl = async (url) => {
    const target = String(url);
    requests.push(target);
    if (target === "/api/preview") return jsonResponse(previewPayload());
    if (target.startsWith(STATIONS_API_URL)) {
      return jsonResponse(
        searchPayload([
          { id: "rhein-koln", name: "KÖLN", water: "RHEIN", location: { km: 688 } },
          { id: "empty-station", name: "LEER", water: "RHEIN", location: { km: 1 } },
        ]),
      );
    }
    if (target === "/api/preview?station=rhein-koln") {
      kolnAttempts += 1;
      return kolnAttempts === 1
        ? jsonResponse({ error: "down" }, 502)
        : jsonResponse(previewPayload({ name: "KÖLN", water: "RHEIN", km: 688 }));
    }
    if (target === "/api/preview?station=empty-station") {
      return jsonResponse(previewPayload({ name: "LEER", water: "RHEIN", km: 1, latest: null }));
    }
    return jsonResponse({ error: "unexpected" }, 500);
  };

  const controller = initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();

  input.value = "köln";
  input.dispatch("input");
  await flushAsync();
  await controller.selectStation({ id: "rhein-koln", name: "KÖLN", water: "RHEIN", km: 688 });
  await flushAsync();
  assert.equal(region.dataset.state, "error");
  const retryButton = findNodeByClass(region, "retry-button");
  assert.ok(retryButton);
  retryButton.dispatch("click");
  await flushAsync();
  assert.equal(region.dataset.state, "loaded");
  assert.equal(
    requests.filter((target) => target === "/api/preview?station=rhein-koln").length,
    2,
  );

  await controller.selectStation({ id: "empty-station", name: "LEER", water: "RHEIN", km: 1 });
  await flushAsync();
  assert.equal(region.dataset.state, "empty");
  assert.equal(findNodeByClass(region, "preview-name").textContent, "LEER");
});

test("stale preview responses do not overwrite a newer station selection", async () => {
  const { doc, region } = fakePreviewDocument("de");
  const pendingPreviews = new Map();
  const fetchImpl = async (url) => {
    const target = String(url);
    if (target === "/api/preview") return jsonResponse(previewPayload());
    const station = new URL(target, "https://wasserspiegel.info").searchParams.get("station");
    const entry = deferred();
    pendingPreviews.set(station, entry);
    return entry.promise;
  };

  const controller = initPreview(doc, fetchImpl, { debounceMs: 0 });
  await flushAsync();

  const first = controller.selectStation({ id: "rhein-koln", name: "KÖLN", water: "RHEIN", km: 688 });
  const second = controller.selectStation({ id: "spree-berlin", name: "BERLIN", water: "SPREE", km: 10 });
  pendingPreviews.get("spree-berlin").resolve(jsonResponse(previewPayload({ name: "BERLIN", water: "SPREE", km: 10 })));
  await second;
  await flushAsync();
  pendingPreviews.get("rhein-koln").resolve(jsonResponse(previewPayload({ name: "KÖLN", water: "RHEIN", km: 688 })));
  await first;
  await flushAsync();

  assert.equal(findNodeByClass(region, "preview-name").textContent, "BERLIN");
});
