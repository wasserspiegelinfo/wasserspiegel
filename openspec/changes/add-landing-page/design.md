# Design

## Context

See `proposal.md` for the motivation. The repository currently contains only the TRMNL plugin: Liquid markups, `src/settings.yml`, Ruby plugin tests, and a Taskfile built around `trmnlp`. The landing page must live beside it without changing the plugin build or the public API.

The public API already exposes `GET https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D`. A live response includes `station.name`, `station.water`, `station.location.km`, `water_level.latest`, `water_level.trend.p1d`, `water_level.trend.p3d`, and `water_level.observations`. The plugin's title bar also defines a three-wave SVG mark that can serve as the project mark.

The page is bilingual (`/` German, `/en/` English). Store links do not exist yet, so they must be centralized and render an honest coming-soon state until real URLs are supplied. The site must run on Cloudflare Pages, with the preview endpoint handled by a Cloudflare Worker route on the same domain.

## Goals / Non-Goals

**Goals:**

- Ship a small static site with no framework, no build step, no third-party fonts or scripts, and no runtime dependency on the TRMNL plugin build.
- Render a live, truthful preview of the TRMNL dashboard from the public API, including loading, empty, and error states.
- Give the page a specific visual identity that belongs to river gauges and ePaper rather than a reusable SaaS template.
- Keep deployment and rollback simple: Pages serves static files, the Worker owns only `/api/preview`.

**Non-Goals:**

- No station picker, no full map dashboard, no search, no user accounts, no analytics, and no client-side data collection.
- No changes to the TRMNL recipe, the public API, the Sailfish OS app, or any existing tests.
- No real store URLs are invented; real URLs are added later in one config file.

## Decisions

### Static pages and shared assets

Use plain HTML, CSS, and ES modules in `site/`:

- `site/index.html` for German, `site/en/index.html` for English.
- `site/styles.css` shared by both pages.
- `site/config.js` holds the centralized store link configuration.
- `site/main.js` loads the preview, renders store link states, and draws the chart.
- `bin/site-dev` starts the local Worker and Pages dev server together for `task site:dev`.

Why: the page has two content routes, one live request, and one chart. A framework or site generator would add a build step and dependencies without helping. Separate HTML files give each language a real URL, correct `lang`, metadata, and `hreflang` links, and work without JavaScript for navigation and copy.

### Preview data flow and Worker contract

The browser requests same-origin `GET /api/preview`. A dedicated Worker at `worker/` handles that route. It fetches only the fixed upstream URL for `rhein-mannheim`, using a short timeout, and returns a reduced JSON shape:

```json
{
  "station": { "name": "...", "water": "...", "km": 424.733 },
  "latest": { "value": 211, "unit": "cm", "timestamp": "..." },
  "trend": { "p1d": -10.8125, "p3d": -28.8646 },
  "observations": [{ "timestamp": "...", "value": 211 }]
}
```

Rules for the Worker:

- Only `GET` succeeds; other methods return `405`.
- The upstream URL is a constant. Query strings from the caller are ignored, and no caller input selects a station or destination.
- Validate the upstream status, JSON shape, finite numbers, and timestamp strings before building the response. Do not pass through unrelated fields such as characteristics or external identifiers.
- Return `502` with `{ "error": "upstream_unavailable" }` for upstream errors, timeouts, or malformed payloads. Do not leak upstream bodies or internal errors.
- Cache successful responses for 300 seconds with the Workers Cache API and send a compatible `Cache-Control` header. Do not cache errors.
- If the upstream returns a valid station but no latest reading, return the station with `latest: null` and an empty or present observations array so the page can show its empty state.

Why a separate Worker: it keeps the Pages output purely static and puts the only dynamic, allowlisted upstream call in one small, testable place. The source also remains plain JavaScript so it can run under Node tests with a mocked `fetch`.

### Local development and deployment

- `task site:build` clean-copies `site/` to `_build/site/` and checks that both language routes and shared assets are present. There is no bundling or transpilation. Only `_build/site/` is replaced, so the existing plugin outputs in `_build/*.html` stay untouched.
- `task worker:dev` runs the preview Worker locally with Wrangler on port 8787.
- `task site:dev` runs the full local stack: it builds the static site, starts the Worker, waits until the local preview endpoint responds, then serves the site through `wrangler pages dev` with `/api` proxied to the Worker. Stopping the command stops both processes. A small launcher under `bin/` owns the start, readiness wait, and cleanup so the Taskfile stays readable.
- `task site:test` and `task worker:test` run the Node tests. `task site:deploy` depends on `site:build` and deploys `_build/site/` to the Pages project. `task worker:deploy` deploys the Worker route.
- Pages project `wasserspiegel` deploys the built `_build/site/` output. Worker `wasserspiegel-preview` deploys with a route for `wasserspiegel.info/api/preview`, after the Pages custom domain and proxied DNS record exist.
- A pure Node test covers the Worker handler without Wrangler. Existing `task test`, `task lint`, and `task build` remain unchanged.

Why a single `site:dev` command: local preview needs both same-origin static files and the `/api/preview` Worker route. One command avoids telling contributors to open two terminals and forget one. Why separate deploy commands: Pages and Worker have separate lifecycles and rollbacks. A failed Worker deploy must not take down static pages, and a Pages rollback should not require reverting the API handler.

### Centralized store links

`site/config.js` exports an object with three keys: `trmnl`, `sailfish`, and `android`. Each value is either an empty string, a placeholder, or an HTTP(S) URL. `site/main.js` updates elements marked with `data-store-link="trmnl"` and similar attributes:

- A valid HTTP(S) URL becomes an anchor with a descriptive label, `target="_blank"`, and `rel="noopener noreferrer"`.
- Empty or placeholder values keep a non-interactive element with a visible "Bald verfügbar" or "Coming soon" label.
- Invalid schemes such as `javascript:` are treated as unset.

Why one config: the user chose placeholders until store listings exist. One file prevents the two language pages from drifting and makes the launch step a one-file edit.

### Visual direction

Design Read: a public data product landing page for river watchers and ePaper users, in a river-gauge broadsheet visual language, dial ENERGY 1 / RHYTHM 2 / MOTION 1.

- **Palette:** paper (`#f3efe3`), ink (`#16201c`), river blue (`#0d5c70`), and one rust accent (`#a84324`) reserved for the live state and the primary link emphasis. Paper and ink carry the page; blue marks water and interactive links; rust is used sparingly. Verify AA contrast for actual pairs during implementation.
- **Typography:** serif display stack (`Georgia`, `Times New Roman`, serif) for the headline to give the page an editorial gauge-sheet voice; system sans for body and controls; tabular monospace only for measured values and timestamps. No web fonts, which avoids layout shift and third-party requests.
- **Composition:** two-column asymmetric top on desktop, with the title and short explanation on the left and the TRMNL preview rendered as a physical ePaper panel on the right. On mobile the preview follows the title, then the facts, then the link section. Avoid a centered hero, rows of identical cards, bento grids, and four-column template footers.
- **Identity motif:** reuse the three-wave SVG mark from `src/shared.liquid`, and place one gauge-tick scale beside the preview that marks real units and range. The scale is functional, not background texture.
- **Theme:** light paper only, with `color-scheme: light`. The page is a digital ePaper broadsheet; a dark tech default would contradict the product. No theme toggle in this change.
- **Motion:** none beyond hover and focus transitions; no pulsing status dots, floating elements, or scroll animations. A real observation timestamp replaces a decorative live indicator.
- **Content order:** headline and short description, live preview with source timestamp, a short "what the display shows" data note, store links, and a minimal footer with GitHub/API/data-source credit. No testimonials, customer counts, uptime claims, pricing, FAQ, or feature-card filler.
- **Copy:** German and English copy written as plain, specific sentences. Avoid em dashes, buzzwords, generic "Get started" calls to action, and unsupported claims. Store links use their real destinations when set; otherwise the coming-soon text is explicit.

### Chart and accessibility

- Draw the 10-day series as an inline SVG line chart with a visible zero or labelled reference, axis labels for dates and centimetres, and the actual readings. No chart library and no remote script.
- Wrap the chart in a `<figure>` with a caption that states the station, period, and units. Provide an accessible summary and a `<details>` table of timestamp/value pairs for screen readers and keyboard users.
- Reserve space for the preview before data arrives to avoid layout shifts. Loading, empty, and error states occupy the same region; no skeleton bars.
- Use semantic landmarks (`header`, `nav` if present, `main`, `footer`), one `h1` per page, descriptive link text, visible focus styles, 44px minimum touch targets, and no horizontal overflow at 320px.
- Respect `prefers-reduced-motion` for any transitions and do not autoplay anything.

### Testing

- Node's built-in test runner covers the Worker handler with mocked upstream responses: success reduction, method rejection, timeout/error, malformed JSON, empty observations, and caching behavior where practical.
- A static-site test checks both HTML routes for required landmarks, `lang`, canonical/alternate links, store link elements, and absence of dead placeholder anchors, plus validates `config.js` URL handling.
- Manual or preview verification checks the live preview request, loading, empty, and error states, the chart table alternative, keyboard focus, mobile width, and both language pages. Do not report performance scores that were not measured.

## Risks / Trade-offs

- [Upstream latency or outage makes the first view blank] -> Worker timeout maps to a clear error state with retry, and the rest of the page is static HTML that renders immediately.
- [Cached preview shows readings up to five minutes old] -> The timestamp is always shown with the data, matching the plugin's own refresh interval; cache TTL is short.
- [Worker route shadows Pages paths if the route is too broad] -> Route only `/api/preview` (or `/api/*` if needed), verify `/` and `/en/` after deploy, and keep static assets out of the Worker.
- [Placeholder links look broken] -> Empty or invalid URLs render visible coming-soon text, never an empty anchor.
- [Page drifts into generic landing-page patterns] -> Follow the declared Design Read, fixed palette, asymmetric composition, and section rules above; run the antislop Delivery Gate before considering the page done.
- [Cloudflare Pages custom domain and Worker route ordering] -> Add the Pages custom domain and proxied DNS first, then attach the Worker route, verify `/` and `/en/` still come from Pages, and record both IDs in the deployment notes.

## Migration Plan

1. Implement `site/`, `worker/`, and the Taskfile build/dev commands, then verify locally with tests, `task site:build`, `task site:dev`, and a browser pass.
2. Create the Cloudflare Pages project for `wasserspiegel` with output directory `_build/site` built by `task site:build`, and attach `wasserspiegel.info` as a custom domain.
3. Deploy the preview Worker and attach the route `wasserspiegel.info/api/preview`. Verify the live preview and both language routes.
4. Fill in the real TRMNL, Sailfish OS, and Android URLs in `site/config.js` once those listings exist, then redeploy Pages.
5. Rollback: redeploy the previous Pages build and previous Worker version, or remove the Worker route to fall back to Pages. The plugin and API are untouched.
