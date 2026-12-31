# Design

## Context

See `proposal.md` — Why, and `specs/public-landing-page/spec.md` for the behavioral contract. The landing page at `/` and `/en/` currently renders a fixed TRMNL preview from same-origin `GET /api/preview`. The Worker (`worker/index.js`) fetches one fixed upstream URL (`rhein-mannheim` summary), reduces it, and caches it for 300 seconds under a single cache key. The site is plain HTML/CSS/ES modules with no build step; `site/main.js` owns preview rendering, charting, localization, and states. The public API exposes `GET /api/v1/stations` with `q`, `collectable`, `limit`, and `offset` filtering (Unicode case-insensitive substring on name or ID) and `GET /api/v1/stations/{id}/summary?period=P10D`, with CORS enabled for the public stations routes.

Two live constraints shape this change:

- Cloudflare Worker routes match the path without the query string, so the current exact `wasserspiegel.info/api/preview` binding serves HTML from Pages for `/api/preview?station=...`. The route must be bound with a trailing wildcard.
- Collectable stations can lack river kilometre data (for example `ostsee-prerow` has `location.km: null` and valid readings). `km` must be nullable across search results, Worker reduction, validation, and rendering.

## Goals / Non-Goals

**Goals:**
- Let visitors search all active collectable stations and preview any selected one, defaulting to `rhein-mannheim`.
- Keep the reduced preview payload, same-origin `/api/preview` contract, 300-second caching, and existing loading/empty/error/chart behavior.
- Keep the Worker safe: no caller-supplied URL or arbitrary path; only one validated station slug selects a fixed API summary path.
- Handle nullable `km` and keep the control accessible, localized in German and English, and usable at 320px.

**Non-Goals:**
- No geolocation/nearby lookup, favorites, station detail view, or map-page changes.
- No new API endpoint, no additional Worker route, and no new frontend dependency.
- No persistence of the selected station in the URL, local storage, or the TRMNL plugin default.

## Decisions

### Browser searches stations directly through the public API

Use `GET https://api.wasserspiegel.info/api/v1/stations?collectable=true&q=<query>&limit=20` from the browser rather than proxying search through the Worker. The API already supports Unicode substring search on station name/ID and `collectable=true`, and its CORS allowlist already covers production and local origins (and current preview origins through the Fly secret). Results are reduced client-side to `{id, name, water, km}` with `km` a finite number or `null`; malformed entries are dropped and invalid top-level responses become a localized search error. Searching requires at least two non-blank characters, debounces (~250 ms), and aborts/ignores stale responses with a request token. Alternative: a Worker search endpoint — extra route/config and duplicated validation without a user-visible benefit.

### Preview Worker accepts only a validated station slug

1. **Route binding and pathname guard.** Update `worker/cloudflare.config.ts` to bind `wasserspiegel.info/api/preview*`. In the Worker, handle only requests whose URL pathname is exactly `/api/preview`; return `404` JSON for other matched `/api/preview*` paths. The local `site:dev` proxy forwards query strings and can hide this binding issue, so deployed custom-domain verification is required.

2. **Parameter parsing.** Read all `station` values with `getAll("station")`:
   - Absent or no parameter uses `rhein-mannheim`.
   - More than one `station` value, an empty value, an overlong value (more than 64 characters), or a value not matching the lowercase slug grammar `^[a-z0-9]+(?:-[a-z0-9]+)*$` after URL decoding returns `400` JSON `{ "error": "invalid_station" }` with `no-store`, before any cache lookup or upstream call. This rejects path segments, URLs, slashes, encoded traversal, whitespace, and repeated parameters.
   - Reuse the same validated slug for both the upstream path and cache key.

3. **Upstream and cache.** Build the upstream URL from the fixed host/path plus the validated slug: `https://api.wasserspiegel.info/api/v1/stations/<slug>/summary?period=P10D`. Never accept a caller-supplied URL or path. Use a per-station cache key (e.g. `https://wasserspiegel.info/api/preview?station=<slug>`, normalizing the default to `rhein-mannheim`) so stations cannot collide.

4. **Body-inclusive timeout.** Keep the `AbortController` timer active through the response status check and JSON body parsing, clearing it only after the body has been read or on failure; a response that sends headers then stalls while streaming its body must become `502`, not hang. Extend Worker tests to simulate a stalled body.

5. **Reduced shape and errors.** Station reduction requires non-empty `name` and `water`; `km` may be a finite number or `null` and remains present in the reduced `station` object (`km: null` when unavailable). Map upstream `404` to `404` JSON `{ "error": "station_not_found" }` with `no-store`; keep other upstream/body-timeout/malformed failures as `502` `{ "error": "upstream_unavailable" }` and non-GET as `405`. Success caching and the rest of the reduced shape stay unchanged.

Alternative: reject unknown station slugs via a hardcoded allowlist — unnecessary because the UI only selects stations returned by the public API and the slug grammar prevents path injection; the Worker maps API 404 clearly.

### Accessible combobox in the preview header

Replace the static `.preview-meta` line ("Rhein bei Mannheim" / "Rhine near Mannheim") on both pages with a labeled search combobox in the preview header; the preview body already renders the station identity, so no station text can go stale.

- Markup: label, `<input role="combobox">` with `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, and an inline `<ul role="listbox">` of `<li role="option">` results below the input (inline flow rather than an overlay so it works at 320px). Keep focus on the input and link the active option with `aria-activedescendant` pointing at the option's id.
- Behavior: type to search after two trimmed characters; ArrowDown/ArrowUp move the active option and update `aria-activedescendant`, Enter selects it, Escape closes results; clicking outside or focus leaving the control closes results; selecting fills the input with the station label, closes the list, and loads `/api/preview?station=<slug>`. No selection keeps the default Mannheim preview.
- Cancellation and live announcements: Escape, outside click, focus leaving the control, query changes, and selection invalidate/abort pending search work so late results cannot reopen the list. A live region (`role="status"` / alert) announces localized loading, no-results, and search-error states; search failure keeps the current preview visible. Preview loading/empty/error/retry continues to use the existing preview region, and retry repeats the last selected station.
- Results and localization: all new strings live in the existing `STRINGS` de/en tables; result labels show station name, river, and kilometre only when a finite `km` exists (omit the kilometre label when absent), and long labels wrap without overflow at 320px.

### Rendering and cancellation

`site/main.js` keeps a preview request token (and search request token/AbortController where supported) so an older search response or preview response cannot overwrite a newer selection or query. Preview validation accepts `km` as a finite number or `null`; the station header omits the kilometre label when unavailable instead of rejecting the preview. Selecting a station calls the same preview load path with the station slug; the retry closure captures the current station slug. The chart and gauge reuse existing rendering without changes.

## Risks / Trade-offs

- **[Routes with query strings]** An exact `/api/preview` Cloudflare route falls through to Pages for `?station=...`. Mitigation: bind `/api/preview*`, guard the exact pathname in the Worker, and smoke-test both bare and query-string requests on the deployed custom domain.
- **[Pages previews lack the Worker]** The Worker is bound only to the `wasserspiegel.info` custom domain; `*.wasserspiegel.pages.dev` requests to `/api/preview` return Pages HTML. Preview deployments can exercise direct station search only when CORS permits, not end-to-end preview selection. Mitigation: document in `site/README.md` and verify selection with `task site:dev` or the deployed custom domain.
- **[Preview deployments without CORS]** Direct browser search needs the preview origin in the API `CORS_ALLOWED_ORIGINS` allowlist. Production/local defaults already cover the deployed and dev origins; preview deployments remain explicit (current secrets and issue `wasserspiegel-api#50` for trusted subdomain patterns). Mitigation: document in `site/README.md`; search failure is a localized non-blocking error.
- **[Stations without river kilometre]** Requiring numeric `km` would reject real collectable stations such as `ostsee-prerow`. Mitigation: allow `station.km` to be `null` across Worker reduction, site validation, search results, and rendering; omit the kilometre label when absent.
- **[Free-text search matches station IDs too]** The API `q` matches name or ID (e.g. `rhein` matches many IDs). Mitigation: display name, river, and km when present so results are disambiguated; no API change needed.
- **[Debounce and cancellation edges]** Older responses can arrive after a newer query/selection or dismissal. Mitigation: per-search and per-preview request tokens plus abort on query change, selection, Escape, outside click, and focus leave; tests cover stale responses and dismissal while loading.
- **[Unknown or non-collectable station]** A stale search result could 404 or have no readings. Mitigation: Worker maps 404 clearly; preview shows existing error/empty states; search is restricted to `collectable=true`.
- **[Cache variant growth]** Caching per station adds entries per selected slug. Mitigation: bounded by user selections and 300s Worker cache TTL.

## Migration Plan

1. Deploy the updated Worker first (`task worker:deploy`) with the `/api/preview*` route binding and exact pathname guard. Verify on the custom domain that both `https://wasserspiegel.info/api/preview` and `https://wasserspiegel.info/api/preview?station=rhein-mannheim` return the reduced JSON (not HTML), and that a selected station returns its own data.
2. Deploy the Pages site (`task site:deploy`). The Worker change is backward compatible: requests without `station` keep returning the Mannheim preview.
3. Roll back by redeploying the previous Pages site first, then restoring the previous Worker if needed; no data or API migration is required.
