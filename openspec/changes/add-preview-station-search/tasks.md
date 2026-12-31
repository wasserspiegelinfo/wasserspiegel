# Tasks

## 1. Worker preview station parameter

- [ ] 1.1 Extend `handlePreview` in `worker/index.js` to read optional `station` from the request URL: default absent to `rhein-mannheim`, validate present values as lowercase station slugs (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), reject invalid values with `400` JSON `{ "error": "invalid_station" }` and `no-store` without calling upstream, build the upstream URL from the fixed API summary path plus the validated slug, use a per-station cache key, and map upstream `404` to `404` JSON `{ "error": "station_not_found" }` while preserving `405` and `502` behavior. Verify `task worker:test` passes with Worker tests covering default, selected station URL and reduced output, invalid/empty/traversal station rejection without upstream calls, unknown station 404 not cached, per-station cache isolation, and existing error/timeout/method tests.
- [ ] 1.2 Update preview response cache behavior and `worker/README.md` notes for `?station=<slug>` syntax, default, errors, and per-station caching; verify `task worker:test` passes and documentation matches the handler behavior and error payloads.

## 2. Landing page station search and selection

- [ ] 2.1 Replace the static `.preview-meta` line on `site/index.html` and `site/en/index.html` with an accessible, localized combobox search control (label, input, listbox) in the preview header, keeping the existing preview region, gauge, and status markup. Verify `task site:test` metadata/markup checks cover both pages, accessible roles/labels, German and English strings, and absence of hardcoded Mannheim meta text.
- [ ] 2.2 Implement station search in `site/main.js`: query `https://api.wasserspiegel.info/api/v1/stations` with `collectable=true`, trimmed `q`, and bounded `limit` after at least two non-blank characters with debounce; reduce results to `{id, name, water, km}` while dropping malformed entries; render localized loading/no-results/search-error states without disrupting the current preview; support ArrowUp/ArrowDown/Enter/Escape, outside click, and result selection. Verify `task site:test` passes pure helper and mocked-fetch tests for search URL construction, min-length gating, result reduction, no-results/error states, and stale search response ignoring.
- [ ] 2.3 Wire station selection into preview loading: request `/api/preview?station=<encoded slug>`, show loading while pending, keep retry bound to the currently selected station, guard stale preview responses, and render the selected station's identity/level/trends/chart through existing renderers. Verify `task site:test` passes mocked-fetch tests for default Mannheim, selecting another station, retry after failure, empty station data, and stale preview response ordering.
- [ ] 2.4 Style the combobox, results list, active option, and localized states for keyboard focus, visible selection, and 320px layout without horizontal overflow in `site/styles.css`; document search/selection and preview-origin CORS dependency in `site/README.md`. Verify `task site:test` asserts the new styles and documentation exists and `task site:build` stages both pages and assets.

## 3. Integration verification

- [ ] 3.1 Run `task worker:test`, `task site:test`, `task site:build`, and `task test`, and verify `git diff` touches only the website repo files described in the proposal; verify no new dependencies and no API/plugin/map changes were introduced.

## Workflow follow-up

- Archive this change after the website PR is reviewed and merged.
