# Proposal

## Why

The landing page shows one fixed station and store links, but visitors cannot browse current river levels geographically. The Sailfish OS app already proves a lightweight, bundled-geometry map is enough to make the station network usable; the website should offer the same core map on the web without adding a mapping library or duplicating the whole app.

## What Changes

- Add a bilingual public map page at `/karte/` (German) and `/en/map/` (English), mirroring the landing page metadata, hreflang alternates, and language switch.
- Render a map of Germany from the Sailfish app's bundled mixed-source geometry (Natural Earth outline and cities, OpenStreetMap rivers under ODbL) as inline SVG, with live station markers fetched directly from `https://api.wasserspiegel.info/api/v1/map/overview?period=P90D`.
- Support bounded pan and zoom, trend-coloured and shape-coded markers (rising, falling, stable, unknown) with an accurate legend, and click/tap selection of a station showing a card with name, river, current level, 1-day change, and trend/level/range status. Include loading, error with retry (for both geometry and data), and empty states.
- Provide an accessible non-map alternative: a collapsible station list of plotted stations with name, river, and level that selects the same station card via keyboard.
- Link to the map from the header navigation of both landing pages and link back to the landing page from the map pages.
- Add the small CORS allowlist needed in the companion API repository (`../wasserspiegel-api`, issue #39) so the browser can fetch the public map overview from `https://wasserspiegel.info` and local development origins. Admin routes remain without CORS.
- Add focused Node tests and extend the existing static build task and docs. No new frontend libraries, no Worker endpoint for map data, no changes to the TRMNL plugin or Sailfish app.
- File follow-up GitHub issues for Sailfish map features intentionally left out of this first version: GPS nearest stations (#17), station/water search and filter (#18), favorites (#19), river view (#20), and station detail/summary (#21).

## Capabilities

### New Capabilities

- `public-river-map`: Public bilingual map page at wasserspiegel.info covering routes, bundled geometry, live station overview data, map interaction, station card, states, accessibility alternative, localization, and the CORS contract required from the public API.

### Modified Capabilities

- `public-landing-page`: Both landing pages gain a header link to the map page, and the local build output includes the new map routes and assets.

## Impact

- `site/`: new German and English map pages, map geometry data derived from `../sailfish-app/qml/data/germany-map.json`, shared map styles, and a vanilla JS map module; header navigation changes on both landing pages.
- `tests/site.test.js`: static and behavior checks for map routes, metadata, geometry/data validation, formatting, localization, and landing-page links.
- `Taskfile.yml` and `site/README.md`: build output checks and local/dev documentation for map pages and the API CORS requirement.
- `../wasserspiegel-api`: new CORS allowlist configuration and middleware for public GET data routes, with tests and README update (issue #39).
- No dependency additions; no Worker route change; no changes to `src/` or `tests/plugin_spec.rb`.
- Deployment depends on the API CORS change shipping before or with the site release; until then the map page shows its error state. Pages preview deployments are not in the default allowlist and need explicit CORS configuration to use live map data.
