# Design

## Context

See `proposal.md` and `specs/public-river-map/spec.md`. The landing page is a framework-free static site (`site/`) served directly by Cloudflare Pages with a small Worker for `/api/preview`. The Sailfish app (`../sailfish-app`) already bundles `qml/data/germany-map.json` with a Germany outline, rivers, cities, bbox, and attribution, and draws it with a custom equirectangular projection. The public API serves `GET /api/v1/map/overview?period=P90D` with coordinates, latest value, trends, and statuses, but currently sends no CORS headers. The map page will call that API directly from the browser, so the companion API repository needs a small CORS allowlist change (wasserspiegel-api issue #39).

## Goals / Non-Goals

**Goals:**
- One self-contained static map page per language with no new runtime dependencies, no map tile service, and no new Worker route.
- Reuse the Sailfish projection, marker semantics, colors, and bundled geometry so both clients describe the same data the same way.
- Keep map data access direct from the browser and constrain the API change to an allowlist on public GET routes.

**Non-Goals:**
- Sailfish feature parity: GPS nearby stations (#17), station/water search and filter (#18), favorites (#19), river view (#20), and station detail/summary (#21) are follow-up GitHub issues.
- Offline caching, client-side persistence, clustering, or a basemap beyond Germany's outline, rivers, and major cities.
- Changing the TRMNL plugin, the existing preview Worker, or the Sailfish app.

## Decisions

### Static pages and module layout

- Add `site/karte/index.html` and `site/en/map/index.html`, mirroring the landing pages' head metadata (including self, alternate, and German `x-default` hreflang links), header/footer shell, and language switch. The header gets a "Karte" / "Map" link on the landing pages and a link back to `/` or `/en/` on the map pages.
- Add one map script `site/map.js` as an ES module and put map-specific styles in the existing `site/styles.css` so the shared paper palette, focus ring, and reduced-motion rules apply unchanged. `site:build` already copies the whole `site/` tree and `bin/site-dev` serves nested directories, so only the Taskfile file checks need extending.
- Export pure helpers from `site/map.js` (projection, viewport clamping, overview/geometry validation and normalization, sorting/formatting, translation lookup) and gate browser init behind `typeof document !== "undefined"`, as `site/main.js` already does, so Node tests can exercise failure, retry, empty, malformed, sorting, formatting, and viewport logic without a DOM.
- Select translations from `document.documentElement.lang` exactly as `site/main.js` does, with complete German and English string tables for every visible and accessible map string.

### Geometry data

- Commit `site/map-data.json` containing only `bbox`, `outline`, `rivers`, `cities`, `attribution`, and `generated_at` extracted from `../sailfish-app/qml/data/germany-map.json`. Do not copy the embedded station snapshot: live stations always come from the API, and stripping the snapshot avoids two conflicting station sources.
- Attribution is regenerated for what is actually rendered: Natural Earth (outline and populated places) and OpenStreetMap contributors, ODbL (rivers). The omitted PEGELONLINE station snapshot is not attributed in the basemap or shown as map data.
- The data file is a manual copy with its attribution preserved and a note in `site/README.md` naming its source. A source-sync script is not worth adding for a mostly static basemap; re-copy manually if the Sailfish geometry changes.
- Load it with `fetch("/map-data.json")` when the map page initializes, in parallel with the station overview request. Validate the shape (`bbox` with finite bounds, arrays for `outline`/`rivers`/`cities`); a missing, invalid, or HTTP-failed geometry file enters the same error-with-retry state, and retry reloads both the geometry and any failed overview request as needed.

### Projection and SVG rendering

- Use the Sailfish equirectangular projection: `x = (lon - minLon) * cos(midLat)`, `y = maxLat - lat`, with the fixed bbox `[5.65, 47.1]..[15.2, 55.15]`. The SVG `viewBox` covers the projected world.
- Render the outline, rivers, cities, and station markers as SVG elements built at runtime from the JSON. Alternative considered: canvas as in QML. SVG was chosen because pointer event delegation, accessible shapes, CSS styling, and resizing are simpler in the browser, and ~700 markers are manageable; if mobile performance turns out poor, switching the marker layer to canvas is an isolated follow-up.
- Pan by dragging with Pointer Events; zoom with `+`/`-`/reset buttons and mouse wheel. Viewport state is `zoom` (bounded `1..14`, matching Sailfish) plus center/translation clamped to the Germany bounds; reset restores the full Germany extent. On touch screens, set `touch-action: pan-y` on the map so vertical swipes still scroll the page to content below while horizontal drags pan the map and buttons handle zoom. Keyboard users do not need to pan or zoom the SVG because the station list is the keyboard path.
- Keep markers at a constant screen size after every zoom and resize by compensating for the viewport scale in each marker's transform, matching the Sailfish behavior where marker radius is screen-based.
- Marker shapes and colors mirror the Sailfish map with accessible variants checked at 3:1 against the map background: rising = upward triangle `#c94f00`, falling = downward triangle `#0072b2`, stable = circle `#007a5e`, unknown = diamond `#6b6b6b` with an outline. Distinct shapes keep the states from relying on color alone. The legend labels all four states and describes stable as within ±5 cm on the 1-day change (matching the API's `p1d` definition: latest minus the previous UTC day's average, not a rolling 24-hour change).
- City labels and river names appear as SVG text with simple overlap suppression for cities, as in the Sailfish canvas. All API and geometry strings are inserted with `textContent`/SVG text nodes, never `innerHTML`.

### Live data and states

- Fetch `https://api.wasserspiegel.info/api/v1/map/overview?period=P90D` directly with `accept: application/json` and `cache: "no-store"`. P90D matches the Sailfish map and makes `range_status` meaningful (the API cap is P90D). No Worker proxy.
- Validation contract:
  - Top-level response must be an object with an array `stations`; otherwise it is a whole-response error (error state with retry).
  - Each station entry is normalized to `{ id, name, water, latitude, longitude, latest: { value, unit, timestamp } | null, p1d: number | null, trendStatus, levelStatus, rangeStatus }`. Entries missing a non-empty `id`, a non-empty `name`, or finite `location.latitude`/`location.longitude` are intentionally omitted from both map and list. Other consumed fields are validated individually: finite `latest.value` plus valid string `timestamp` (unit defaults to `"cm"`), finite `trend.p1d`, and statuses normalized to the known values (`rising`/`falling`/`stable`/`unknown`, `near_low`/`normal`/`near_high`/`unknown`) with anything else becoming `unknown`. Missing or malformed optional fields become explicit unavailable/unknown values, not a whole-response failure.
- States: loading message while geometry or overview is pending; error panel with retry for geometry/overview network, HTTP, parse, or top-level shape failures; empty state when the normalized station list is empty. A station card shows name, river, current level with unit and measurement timestamp if present, 1-day change, and `trendStatus`/`levelStatus`/`rangeStatus` labels, using explicit localized unavailable labels for missing values.
- Selecting a marker (click/tap with a small nearest-marker hit radius, matching the Sailfish approach) highlights it and opens the card; clicking the map background or the card's close button clears the selection.

### Accessible station list

- Render a collapsed `<details>` element under or beside the map with exactly the plotted stations sorted by river then name, showing name, river, and current level. Each entry is a real `<button>` that selects the station and opens the same card. This gives keyboard and screen-reader users access to every map station without putting 700 markers in the tab order.
- The map `<svg>` gets a descriptive `role="img"` label; the station card and status regions use `aria-live` where content changes. Map controls are `<button>` elements with visible focus and 44px targets.
- All colors use the existing palette/contrast (trend colors are checked against the paper background for WCAG AA non-text/icon contrast); add non-color shapes as noted above.

### API CORS allowlist

- In `../wasserspiegel-api`, add a `CORS_ALLOWED_ORIGINS` config value (comma-separated; unset or blank uses defaults; empty entries are ignored; duplicates deduplicated). Each origin must be exactly scheme + host + optional port, rejecting paths, query, fragments, credentials, wildcards, and `null`; invalid values fail startup. Defaults: `https://wasserspiegel.info`, `http://127.0.0.1:8788`, `http://localhost:8788`.
- Apply `tower-http`'s `CorsLayer` (enable the existing crate's `cors` feature rather than adding a new dependency) to the public data router (`routes::stations` + `routes::map`) as the outermost layer, wrapping the rate-limit layer, before merging with admin/system routes. This ensures allowed-origin 400/429 responses also carry CORS headers while admin routes and unmatched paths get none.
- Allowed origins are echoed with `Vary: Origin`; methods are `GET`, `HEAD`, `OPTIONS`; no credentials; no wildcard. Preflight is answered by the CORS layer with a successful 2xx response (accept 200 or 204 rather than depending on one status code). `OPTIONS` is intercepted before the route's method rejection.
- Alternatives considered: a Worker proxy for map data (rejected because the user chose direct browser access, the data is public read-only, and the API change is small and useful to other browser clients); wildcard `*` (rejected in favor of an explicit configurable allowlist).

## Risks / Trade-offs

- [API CORS not deployed when the map page goes live] → Deploy the API change first (it is additive and safe) before merging/releasing the site change; until then the map shows its error state with retry.
- [Cloudflare Pages preview deployments are not in the default allowlist] → Preview sites will fail the map fetch unless their origin is added to `CORS_ALLOWED_ORIGINS`; document this in `site/README.md` and the API README, and add preview origins deliberately when needed.
- [Manual geometry copy drifts from Sailfish] → `map-data.json` records `generated_at` and attribution, and `site/README.md` names its source; geometry is effectively static.
- [700 SVG markers on low-end phones] → Markers are simple shapes with one delegated listener and constant screen size; if profiling shows jank, move the marker layer to canvas or add clustering as a follow-up.
- [API rate limit on shared IPs] → One overview request per page view; `cache: "no-store"` prioritizes freshness and the page has a retry action. No client-side cache in v1.
- [Attribution/licensing] → Preserve the Natural Earth and OpenStreetMap (ODbL) attribution matching the retained geometry; document that the PEGELONLINE station snapshot was omitted.

## Migration Plan

1. Ship the API CORS change (issue #39) and verify with `curl -H "Origin: https://wasserspiegel.info"` on `/api/v1/map/overview`, including a disallowed origin and an admin route.
2. Commit the static map pages, geometry data, script, styles, tests, docs, and Taskfile checks; Pages deploys from `main` (or `task site:deploy`) with no Worker change. Local development works against the production API because local origins are in the default allowlist.
3. Rollback: revert the site commit to remove the map pages and header links; the API CORS change is additive and can remain. To disable map access at the API, remove the public routers' CORS layer or clear the allowlist value.
