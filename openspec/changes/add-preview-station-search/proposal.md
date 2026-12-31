# Proposal

## Why

The landing page's live TRMNL preview always shows the `rhein-mannheim` station, so visitors cannot see current readings for their own city or waterway. The public API already exposes searchable, CORS-enabled station data and per-station summaries, so the preview can let visitors choose another station without a new backend.

## What Changes

- Add a localized station/city search control to the live preview section on `/` and `/en/`. It searches active collectable stations directly through `GET https://api.wasserspiegel.info/api/v1/stations?collectable=true&q=<text>&limit=20` and shows station name, river, and river kilometre to disambiguate results.
- Keep `rhein-mannheim` as the initial default. Selecting a search result reloads the preview for that station; the preview heading text becomes dynamic rather than staying hardcoded to "Rhein bei Mannheim"/"Rhine near Mannheim".
- Extend the same-origin `GET /api/preview` Worker route with an optional validated `station=<slug>` query parameter. Without it, behavior stays `rhein-mannheim`; with it, the Worker fetches the fixed API summary path for that slug, caches per station, and still returns only the reduced preview shape. Station river kilometres are nullable (some collectable stations have no kilometre), unknown stations return a JSON 404, and upstream/body-timeout/malformed failures stay 502.
- Bind the Worker route as `wasserspiegel.info/api/preview*` with an exact `/api/preview` pathname guard, because Cloudflare routes without a wildcard do not match query strings.
- Provide accessible keyboard combobox behavior with localized search loading, no-results, error, and selection states, cancel/ignore out-of-order searches and preview loads, and keep the layout usable at 320px. Reuse the existing loading/empty/error preview states and chart rendering.
- Update the landing-page spec, README, and Node tests for the site and Worker.

## Capabilities

### New Capabilities

<!-- None. -->

### Modified Capabilities

- `public-landing-page`: the live preview station becomes selectable (default Mannheim) with station search, and the preview endpoint accepts a validated `station` slug while keeping the reduced response and failure behavior.

## Impact

- `site/`: preview markup on German and English landing pages, `site/main.js` search/selection/rendering logic, and `site/styles.css` combobox/result states.
- `worker/index.js` and `worker/cloudflare.config.ts`: `station` query validation, nullable `km`, per-station upstream URL and cache key, explicit invalid/unknown-station error mapping, body-inclusive timeout, and `/api/preview*` route binding with an exact pathname guard; still one Worker route.
- `tests/site.test.js` and `worker/index.test.js`: search/selection/keyboard/localization/error tests and Worker parameter/cache/404 tests.
- `site/README.md`: preview configuration and behavior notes.
- No new dependencies, no API changes, and no changes to the TRMNL plugin, map page, or Sailfish/Android apps. Direct browser search relies on the existing public API CORS allowlist for `/api/v1/stations*`.
