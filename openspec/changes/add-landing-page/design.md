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
- `bin/site-dev` starts the local Worker with `cf dev` and serves the static site on a local port with a small Node proxy for `/api/preview`, so `task site:dev` needs no Wrangler or extra dependencies.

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

The Worker project uses the Cloudflare CLI (`cf`) and a typed `worker/cloudflare.config.ts` instead of Wrangler configuration. That file declares the Worker name, entrypoint, compatibility date, cache settings, and the `/api/preview` fetch route. A minimal `worker/package.json` sets `"type": "module"` and pins `cf` as a development dependency so the configuration import resolves. There is no `wrangler.jsonc`, `wrangler.toml`, or `npx wrangler` command anywhere in the plan.

Rules for the Worker:

- Only `GET` succeeds; other methods return `405`.
- The upstream URL is a constant. Query strings from the caller are ignored, and no caller input selects a station or destination.
- Validate the upstream status, JSON shape, finite numbers, and timestamp strings before building the response. Do not pass through unrelated fields such as characteristics or external identifiers.
- Return `502` with `{ "error": "upstream_unavailable" }` for upstream errors, timeouts, or malformed payloads. Do not leak upstream bodies or internal errors.
- Cache successful responses for 300 seconds with the Workers Cache API and send a compatible `Cache-Control` header. Do not cache errors.
- If the upstream returns a valid station but no latest reading, return the station with `latest: null` and an empty or present observations array so the page can show its empty state.

Why a separate Worker: it keeps the Pages output purely static and puts the only dynamic, allowlisted upstream call in one small, testable place. The source also remains plain JavaScript so it can run under Node tests with a mocked `fetch`.

### Local development and deployment

- Prerequisite: install `cf` 1.0 or newer. Commands are `cf auth login`, `cf dev`, `cf deploy`, and the `cf pages` project/deployment commands; no Wrangler commands are used.
- `task site:build` clean-copies `site/` to `_build/site/` and checks that both language routes and shared assets are present. There is no bundling or transpilation. Only `_build/site/` is replaced, so the existing plugin outputs in `_build/*.html` stay untouched.
- `task worker:dev` runs the preview Worker locally from `worker/` with `cf dev` on port 8787.
- `task site:dev` runs the full local stack: it builds the static site, starts the Worker with `cf dev`, waits until the local preview endpoint responds, then serves `_build/site/` with a small Node static server in `bin/site-dev` that proxies `/api/preview` to port 8787. Stopping the command stops both processes. The JSON API endpoint stays same-origin during local development.
- `task site:test` and `task worker:test` run the Node tests. `task site:deploy` depends on `site:build` and triggers `cf pages deployments create wasserspiegel --branch main`; the Git-connected Pages project publishes the committed `site/` directory directly, with no Pages build command. `task worker:deploy` runs `cf deploy` from `worker/`; `cf deploy --dry-run` validates the Worker without uploading.
- Pages project `wasserspiegel` is connected to the GitHub repository with `site/` as its output directory; pushes to `main` release the page and feature branches get preview deployments. Worker `wasserspiegel-preview` deploys with a route for `wasserspiegel.info/api/preview` declared in `worker/cloudflare.config.ts`, after the Pages custom domain and proxied DNS record exist.
- A pure Node test covers the Worker handler without `cf`. Existing `task test`, `task lint`, and `task build` remain unchanged.

Why a single `site:dev` command: local preview needs both same-origin static files and the `/api/preview` Worker route. One command avoids telling contributors to open two terminals and forget one. Why a small static proxy instead of a Pages dev command: `cf` is the project's Cloudflare CLI, and a tiny local server gives the same origin behavior without bringing Wrangler back. Why Git-connected Pages: `cf pages deploy` is not supported for legacy Pages direct upload in `cf` 1.2, while a GitHub-connected Pages project publishes the committed `site/` directory without a build command and gives automatic releases and previews. Why separate deploy commands: Pages and Worker have separate lifecycles and rollbacks. A failed Worker deploy must not take down static pages, and a Pages rollback should not require reverting the API handler.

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
- [`cf` CLI version differences or legacy Pages support] -> Require `cf` 1.0 or newer, pin it in both package manifests, use `cf deploy --dry-run` for the Worker and `cf pages` project/deployment API commands for Pages; `cf` 1.2 rejects legacy `cf pages deploy`, so the Pages project is Git-connected and publishes the committed `site/` directory with no build command.

## Migration Plan

1. Implement `site/`, `worker/`, `worker/cloudflare.config.ts`, and the Taskfile build/dev commands, then verify locally with Node tests, `task site:build`, `task site:dev`, `cf deploy --dry-run`, and a browser pass.
2. Create the GitHub-connected Cloudflare Pages project for `wasserspiegel` with output directory `site` and no build command, connect the custom domain `wasserspiegel.info`, and trigger a deployment with `cf pages deployments create`.
3. Deploy the preview Worker with `cf deploy` so the `/api/preview` route from `worker/cloudflare.config.ts` is attached. Verify the live preview and both language routes.
4. Fill in the real TRMNL, Sailfish OS, and Android URLs in `site/config.js` once those listings exist, then redeploy Pages.
5. Rollback: redeploy the previous Pages build and previous Worker version, or remove the Worker route to fall back to Pages. The plugin and API are untouched.
