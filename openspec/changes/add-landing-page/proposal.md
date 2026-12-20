# Proposal

## Why

`wasserspiegel.info` has no public entry point for the project. People who find the API, the TRMNL recipe, or the apps need one page that shows what Wasserspiegel does, proves the plugin works with live river data, and points to each way to use it. The current repository only contains the TRMNL plugin, so the landing page must live beside it without disturbing the plugin build.

## What Changes

- Add a static, bilingual landing page at `wasserspiegel.info` served by Cloudflare Pages:
  - German at `/`, English at `/en/`, with correct `lang`, titles, descriptions, canonical URLs, and `hreflang` alternates.
  - A small language switch between the two URLs.
- Show a live TRMNL plugin preview driven by real data from `api.wasserspiegel.info`:
  - Display the default station (`rhein-mannheim`) with station name, river, kilometre, current level, 1-day and 3-day changes, and a 10-day chart rendered as inline SVG.
  - Include loading, empty, and upstream-error states, with a retry action for errors.
  - Keep preview data on the page, without loading TRMNL's framework or Highcharts.
- Add a Cloudflare Worker endpoint at `/api/preview` using the Cloudflare CLI (`cf`) and a typed `cloudflare.config.ts` configuration that:
  - Fetches the station summary from `https://api.wasserspiegel.info`, validates and reduces it to the fields the page renders, and returns JSON.
  - Caches successful responses for a short TTL and returns a clear error payload when the upstream fails.
  - Accepts no user-controlled upstream URL or station slug.
- Link to the TRMNL recipe, Sailfish OS app store, and Android app store using one centralized link configuration:
  - Unset or placeholder URLs render as visible "coming soon" text, not dead links.
  - Real URLs become ordinary external links with safe attributes.
- Add focused Node tests and Taskfile commands to build the static page, run the page and Worker locally, test both parts, and deploy them.
- Keep the existing TRMNL plugin, API, and Sailfish app code unchanged.

## Capabilities

### New Capabilities

- `public-landing-page`: Public landing page for wasserspiegel.info, covering bilingual static routes, live TRMNL preview, store links, visual direction, accessibility, and Cloudflare Pages/Worker delivery.

### Modified Capabilities

None.

## Impact

- New `site/` directory for the static Pages output: HTML, CSS, JavaScript, and centralized link configuration.
- New `worker/` directory for the preview Worker and its configuration.
- `Taskfile.yml` gains site and Worker build, local dev, test, and deploy commands, including a single local command that serves the page with its preview endpoint.
- Cloudflare configuration with `cf` (Cloudflare CLI 1.0+): one GitHub-connected Pages project publishing the committed `site/` directory at `wasserspiegel.info`, one Worker route for `/api/preview` configured in `worker/cloudflare.config.ts`, and the corresponding DNS/custom-domain setup. No Wrangler configuration files or `npx wrangler` commands.
- No changes to `src/`, `tests/`, plugin polling URLs, or the public API.
- Store URLs remain placeholders until the TRMNL recipe, Sailfish OS listing, and Android listing exist.
