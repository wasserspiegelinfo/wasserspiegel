# Tasks

## 1. Public API CORS allowlist (companion repo `../wasserspiegel-api`, issue #39)

- [ ] 1.1 Add `CORS_ALLOWED_ORIGINS` config parsing and validation with defaults `https://wasserspiegel.info`, `http://127.0.0.1:8788`, `http://localhost:8788`; blank/unset uses defaults, empty entries are ignored, duplicates deduplicated, and each origin must be scheme + host + optional port with no path/query/fragment/credentials/wildcard/`null`; verify with `cargo test` config tests covering defaults, custom list, whitespace, duplicates, invalid URL/path/wildcard/`null` rejection.
- [ ] 1.2 Enable the `cors` feature on the existing `tower-http` dependency and apply a `CorsLayer` as the outermost layer on the public stations + map data router, wrapping rate limiting, with allowed-origin echo, `Vary: Origin`, no credentials, and `GET`/`HEAD`/`OPTIONS`; verify tests for allowed origin, disallowed origin, preflight success (2xx) with allowed methods, allowed-origin 400/429/error responses, and no CORS headers on admin routes, with `cargo test` and `cargo clippy`.
- [ ] 1.3 Document `CORS_ALLOWED_ORIGINS` (syntax, defaults, preview-domain note) and the CORS behavior in the API `README.md` and add a `CHANGELOG.md` entry; verify the documented defaults match `Config::from_lookup` and `cargo test` passes.

## 2. Map geometry, pages, and navigation

- [ ] 2.1 Extract geometry-only `site/map-data.json` (`bbox`, `outline`, `rivers`, `cities`, `attribution`, `generated_at`) from `../sailfish-app/qml/data/germany-map.json`, omitting the station snapshot and regenerating attribution for only Natural Earth (outline/cities) and OpenStreetMap contributors ODbL (rivers); verify with a Node script that keys match, bbox is the expected Germany bounds, attribution names those retained sources and not PEGELONLINE, and no `stations` key exists.
- [ ] 2.2 Add `site/karte/index.html` and `site/en/map/index.html` with language, title, description, canonical, self/alternate/`x-default` hreflang links, language switch, landing back link, header/footer shell, map region, card region, and station-list container; verify with `task site:test` route/metadata checks.
- [ ] 2.3 Add a header "Karte" / "Map" link to `site/index.html` and `site/en/index.html` pointing to `/karte/` and `/en/map/`; verify `task site:test` checks both links and existing landing tests still pass.
- [ ] 2.4 Add map styles to `site/styles.css` using the existing palette, focus ring, reduced-motion rule, 44px controls, and responsive layout from 320px; verify `task site:test` style-token checks and a manual 320px viewport check without horizontal overflow.

## 3. Map behavior

- [ ] 3.1 Implement pure helpers in `site/map.js` for the Sailfish equirectangular projection, viewport clamping/reset calculations, overview/geometry validation and normalization (skip entries lacking id/name/coords; normalize statuses and optional values; fail top-level invalid shape), sorting, and localized level/delta formatting for German and English selected from document language; verify Node tests cover valid, missing-coordinate, nested malformed optional fields, malformed top-level, malformed geometry, unknown-status, sorting, formatting, and viewport calculations.
- [ ] 3.2 Render the SVG basemap from `/map-data.json` (outline, rivers, cities with overlap-suppressed labels, accurate attribution) with pointer-drag pan, bounded zoom (`1..14`), `+`/`-`/reset controls, clamped viewport, constant-size markers after zoom/resize, and `touch-action: pan-y` so vertical touch scrolling reaches content below the map; verify in `task site:dev` that geometry draws, pan/zoom/reset update the viewBox within bounds, keyboard zoom buttons work, vertical touch scroll works at 320px, and no external tile requests are made.
- [ ] 3.3 Fetch `https://api.wasserspiegel.info/api/v1/map/overview?period=P90D` directly, render status-shaped markers at constant screen size, show the four-state legend with accurate "±5 cm on the 1-day change" wording, and implement loading, error-with-retry (for geometry and overview failures), and empty states; verify Node tests for HTTP failure, JSON parse failure, geometry failure, retry invocation, empty-after-coordinate-filtering, and manual `/karte/` check.
- [ ] 3.4 Implement marker selection (click/tap nearest-marker hit radius), background-click clearing, and the dismissible station card showing name, river, level, 1-day change, trend/level/range statuses, and explicit localized unavailable labels with selection highlight; verify manual checks on desktop and touch-sized viewport with a station that has data and one without, plus pure-helper tests for card formatting.
- [ ] 3.5 Implement the collapsed `<details>` station list containing exactly the plotted stations sorted by river then name with buttons that select the same station/card, all strings localized; verify by keyboard-only navigation (expand, tab, Enter), screen-reader-visible button names, and Node tests for sorting/filtering consistency.

## 4. Build, tests, and documentation

- [ ] 4.1 Extend `Taskfile.yml` `site:build` checks to require `_build/site/karte/index.html`, `_build/site/en/map/index.html`, `_build/site/map-data.json`, and `_build/site/map.js`, and confirm `_build/full.html` remains untouched; verify with `task site:build`.
- [ ] 4.2 Extend `tests/site.test.js` with map-route metadata (including `x-default`), geometry shape/attribution, landing header links, localization copy assertions (including no "24 h" stable wording), and map module helper/failure/retry tests; verify `task site:test` passes.
- [ ] 4.3 Update `site/README.md` to document the map routes, geometry source/attribution and manual refresh, direct API call with its CORS dependency (wasserspiegel-api issue #39), Pages preview-domain allowlist note, and local development behavior; verify the documented URLs and commands work as written.

## 5. Integration verification

- [ ] 5.1 Run `task site:test`, `task worker:test`, `task site:build`, and the API `cargo test` suite; verify all pass and worker behavior is unchanged.
- [ ] 5.2 Smoke-test the built site with a browser at 320px and desktop: map loads live data, pan/zoom/reset/selection/background-clear/card/legend/list work, touch vertical scrolling works, geometry and data error retry recovers, localization is complete in both languages, focus is visible, reduced motion is respected, and only same-origin assets plus `api.wasserspiegel.info` are requested.

## Workflow follow-up

- Archive the change after review and API CORS deployment are complete.
- Follow-up feature gaps are tracked as GitHub issues in wasserspiegelinfo/wasserspiegel: #17 GPS nearest stations, #18 station/water search and filter, #19 favorites, #20 river view, #21 station detail/summary. API CORS is wasserspiegelinfo/wasserspiegel-api#39.
