# Tasks

## 1. Preview Worker

- [ ] 1.1 Create the plain JavaScript Worker handler in `worker/` for `GET /api/preview`: fetch the fixed `rhein-mannheim` summary URL with a short timeout, validate and reduce station/latest/trend/observations, return `405` for other methods, and return `502` JSON for upstream failures or malformed data. Add `worker/index.test.js` with mocked `fetch` covering success, missing observations, upstream error, malformed payload, timeout, and method rejection; verify `node --test worker/index.test.js` passes.
- [ ] 1.2 Add Workers Cache API caching for successful responses with a 300-second TTL, without caching errors, and add `worker/wrangler.jsonc` with the Worker name, compatibility date, and route for `wasserspiegel.info/api/preview`. Extend Worker tests to cover cache hits and error non-caching; verify tests pass and `npx wrangler deploy --dry-run --config worker/wrangler.jsonc` succeeds.
- [ ] 1.3 Add `worker:test`, `worker:dev`, and `worker:deploy` Taskfile tasks and document local Worker usage in `worker/README.md`. Verify `task worker:test` passes and the documented local command serves `/api/preview`.

## 2. Static pages and store links

- [ ] 2.1 Create `site/config.js` with the `trmnl`, `sailfish`, and `android` link slots, plus link-state handling in `site/main.js` so valid HTTP(S) URLs become external anchors with descriptive labels and `rel="noopener noreferrer"`, while empty, placeholder, or invalid URLs show a visible coming-soon label with no anchor. Add Node tests for all link states; verify the tests pass.
- [ ] 2.2 Create `site/styles.css`, `site/index.html` (German), and `site/en/index.html` (English) following the design direction: paper/ink/river palette, serif display with system body, asymmetric hero with the live preview panel, three-wave mark from `src/shared.liquid`, gauge scale, store-link section, and minimal footer. Include correct `lang`, unique titles/descriptions, canonical and `hreflang` links, and a language switch. Add `tests/site.test.js` checking both pages for required landmarks, metadata, language switch, store link slots, and no dead placeholder anchors; verify `node --test tests/site.test.js` passes.
- [ ] 2.3 Check the static pages in a browser at 320px, 768px, and desktop widths: no horizontal overflow, visible keyboard focus, 44px touch targets, WCAG AA contrast, working language switch, and reduced-motion handling. Fix any issues found and record the checked widths and results in the change verification notes.

## 3. Live TRMNL preview and chart

- [ ] 3.1 Wire `site/main.js` to fetch `/api/preview` and render the station name, river, kilometre, current level, 1-day and 3-day changes, and observation timestamp. Implement the loading, empty, and error states, including a working retry button, and reserve preview space to prevent layout shift. Verify in a browser with a mocked or local Worker response that loading, populated, empty, error, and retry states all render without placeholder readings.
- [ ] 3.2 Draw the 10-day observations as an inline SVG line chart inside a `<figure>` with a caption describing station, period, and units, plus an accessible summary and a `<details>` table of timestamp/value pairs. Do not add a chart library or remote script. Verify with a response containing observations that the chart and table match the returned values and are reachable by keyboard.
- [ ] 3.3 Run a browser pass of the completed page against the local Worker and the public API: confirm the preview shows a real timestamp, real values, a chart with table alternative, and clean error/retry behavior when the Worker is stopped. Fix any defects and record the result.

## 4. Integration, docs, and delivery

- [ ] 4.1 Add `site:build`, `site:dev`, `site:test`, and `site:deploy` Taskfile tasks plus `bin/site-dev`: `site:build` clean-copies `site/` to `_build/site/` and checks both language pages and assets, `site:dev` builds, starts the Worker, waits for `/api/preview`, and serves the site through `wrangler pages dev` with `/api` proxied to port 8787, and `site:deploy` builds before deploying `_build/site/`. Verify `task site:build` leaves existing `_build/*.html` files untouched, `task --list` shows all new tasks, and `task site:dev` serves `/`, `/en/`, and `/api/preview` locally and stops both processes on exit.
- [ ] 4.2 Document Cloudflare Pages and Worker setup plus the local workflow in `site/README.md`: Pages project `wasserspiegel` with built output `_build/site/`, custom domain `wasserspiegel.info`, Worker route `/api/preview`, `task site:build`, `task site:dev` (and its local URL), `task worker:dev`, deploy commands, rollback steps, and where to fill the real store URLs. Verify every documented command matches the Taskfile and the files.
- [ ] 4.3 Run `node --test tests/site.test.js worker/index.test.js`, `task test`, and `task lint` to confirm the landing tests pass and the existing TRMNL plugin checks remain unchanged. Verify all commands pass.
- [ ] 4.4 Deploy the static site to Cloudflare Pages and the Worker route to Cloudflare, then verify `https://wasserspiegel.info/`, `https://wasserspiegel.info/en/`, the language switch, `/api/preview`, the live preview, and the Pages fallback for non-API paths. Leave store URLs as placeholders until real listings exist.
- [ ] 4.5 Run the antislop Delivery Gate on both pages and record a full PASS/FAIL report with evidence: no em dashes, no mobile overflow, no fabricated statistics/testimonials/claims, no dead controls or links, loading/empty/error states present, keyboard focus and landmarks working, one clear focal point, consistent palette and typography, no template layout, no forced animations or glow, and every section serving the product. Fix any failure before marking complete.

## Workflow follow-up

- Fill the real TRMNL recipe, Sailfish OS store, and Android store URLs in `site/config.js` once those listings exist, then redeploy the Pages site.
- Archive the change after review and verification are complete.
