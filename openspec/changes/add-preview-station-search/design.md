# Design

## Context

See `proposal.md` — Why, and `specs/public-landing-page/spec.md` for the behavioral contract. The landing page at `/` and `/en/` currently renders a fixed TRMNL preview from same-origin `GET /api/preview`. The Worker (`worker/index.js`) fetches one fixed upstream URL (`rhein-mannheim` summary), reduces it, and caches it for 300 seconds under a single cache key. The site is plain HTML/CSS/ES modules with no build step; `site/main.js` owns preview rendering, charting, localization, and states. The public API exposes `GET /api/v1/stations` with `q`, `collectable`, `limit`, and `offset` filtering (Unicode case-insensitive substring on name or ID) and `GET /api/v1/stations/{id}/summary?period=P10D`, with CORS enabled for the public stations routes.

## Goals / Non-Goals

**Goals:**
- Let visitors search all active collectable stations and preview any selected one, defaulting to `rhein-mannheim`.
- Keep the reduced preview payload, same-origin `/api/preview` contract, 300-second caching, and existing loading/empty/error/chart behavior.
- Keep the worker safe: no caller-supplied URL or arbitrary path; only a validated station slug selects a fixed API summary path.
- Keep the control accessible, localized in German and English, and usable at 320px.

**Non-Goals:**
- No geolocation/nearby lookup, favorites, station detail view, or map-page changes.
- No new API endpoint, no new Worker route, and no new frontend dependency.
- No persistence of the selected station in the URL, local storage, or the TRMNL plugin default.

## Decisions

### Browser searches stations directly through the public API

Use `GET https://api.wasserspiegel.info/api/v1/stations?collectable=true&q=<query>&limit=20` from the browser rather than proxying search through the Worker. The API already supports Unicode substring search on station name/ID and `collectable=true`, and its CORS allowlist already covers production and local origins (and the current preview origins through the Fly secret). Results are reduced client-side to `{id, name, water, km}`; malformed entries are dropped and invalid top-level responses become a localized search error. Searching requires at least two non-blank characters, debounces (~250 ms), and aborts/ignores stale responses with a request token. Alternative: a Worker search endpoint — extra route/config and duplicated validation without a user-visible benefit.

### Preview Worker accepts only a validated station slug

Extend `handlePreview` to read `station` from the request URL:

- Absent parameter defaults to `rhein-mannheim`.
- Present parameter must match a lowercase slug (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), matching API station IDs; otherwise return `400` JSON `{ "error": "invalid_station" }` with `no-store` and do not call upstream.
- Build the upstream URL from the fixed host/path plus the validated slug: `https://api.wasserspiegel.info/api/v1/stations/<slug>/summary?period=P10D`. Never accept a caller-supplied URL or path.
- Use a per-station cache key (e.g. `https://wasserspiegel.info/api/preview?station=<slug>`, with the default normalized to `rhein-mannheim`) so stations cannot collide.
- Map upstream `404` to `404` JSON `{ "error": "station_not_found" }` with `no-store`; keep other upstream/timeout/malformed failures as `502` `{ "error": "upstream_unavailable" }` and non-GET as `405`. Success caching/reduced shape stays unchanged.

Alternative: reject unknown station slugs via a hardcoded allowlist — unnecessary because the UI only selects stations returned by the public API and the slug grammar prevents path injection; the Worker maps API 404 clearly.

### Accessible combobox in the preview header

Replace the static `.preview-meta` line ("Rhein bei Mannheim" / "Rhine near Mannheim") on both pages with a labeled search combobox in the preview header; the preview body already renders the station identity, so no station text can go stale.

- Markup: label, `<input role="combobox">` with `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, and an inline `<ul role="listbox">` of `<li role="option">` results below the input (inline flow rather than an overlay so it works at 320px).
- Behavior: type to search after two trimmed characters; ArrowDown/ArrowUp move the active option, Enter selects it, Escape closes results; clicking outside closes results; selecting fills the input with the station label, closes the list, and loads `/api/preview?station=<slug>`. No selection keeps the default Mannheim preview.
- States: localized loading, no-results, and search-error messages (with retry/query re-run on next input); current preview stays visible on search failure. Preview loading/empty/error/retry continues to use the existing preview region and retry repeats the last selected station.
- Localization: all new strings live in the existing `STRINGS` de/en tables; result labels show station name, river, and km.

### Rendering and cancellation

`site/main.js` keeps a preview request token (and search request token/AbortController where supported) so an older search response or preview response cannot overwrite a newer selection or query. Selecting a station calls the same preview load path with the station slug; the retry closure captures the current station slug. The chart and gauge reuse existing rendering without changes.

## Risks / Trade-offs

- **[Preview deployments without CORS]** Direct browser search needs the preview origin in the API `CORS_ALLOWED_ORIGINS` allowlist. Production/local defaults already cover the deployed and dev origins; preview deployments remain explicit (current secrets and issue `wasserspiegel-api#50` for trusted subdomain patterns). Mitigation: document in `site/README.md`; search failure is a localized non-blocking error.
- **[Free-text search matches station IDs too]** The API `q` matches name or ID (e.g. `rhein` matches many IDs). Mitigation: display name, river, and km so results are disambiguated; no API change needed.
- **[Debounce and cancellation edges]** Older responses can arrive after a newer query/selection. Mitigation: per-search and per-preview request tokens plus abort; tests cover stale responses.
- **[Unknown or non-collectable station]** A stale search result could 404 or have no readings. Mitigation: Worker maps 404 clearly; preview shows existing error/empty states; search is restricted to `collectable=true`.
- **[Cache variant growth]** Caching per station adds entries per selected slug. Mitigation: bounded by user selections and 300s Worker cache TTL.

## Migration Plan

Deploy the updated Worker (`task worker:deploy`) and Pages site (`task site:deploy`) from the website repo. The Worker change is backward compatible: requests without `station` keep returning the Mannheim preview under the default behavior. Roll back by redeploying the previous Worker/site versions; no data or API migration is required.
