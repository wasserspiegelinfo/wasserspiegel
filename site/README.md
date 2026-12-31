# Landing page and map

Static bilingual site for `wasserspiegel.info`. German pages are served at `/` and `/karte/`, English pages at `/en/` and `/en/map/`. The site has no framework and no build step: `site/` is the complete static output.

The live TRMNL preview calls same-origin `/api/preview`, which is served by the Worker in `../worker/`. The map page fetches the public map overview directly from `https://api.wasserspiegel.info/api/v1/map/overview?period=P90D` and renders Germany's outline, rivers, cities, and live station markers as inline SVG.

## Live TRMNL preview and station search

The preview defaults to `rhein-mannheim` and includes a localized station search combobox on `/` and `/en/`. Typing at least two characters searches active collectable stations directly through `https://api.wasserspiegel.info/api/v1/stations?collectable=true&q=<query>&limit=20` and lists station name, river, and kilometre when available. Some collectable stations have no river kilometre (`km` is nullable), so the kilometre label is omitted when absent. Search errors and no-results states stay local to the control and do not clear the current preview.

Selecting a result requests `/api/preview?station=<encoded slug>`. The Worker validates a single decoded lowercase station slug (at most 64 characters), rejects invalid/duplicate/overlong values, fetches the fixed API summary path for that slug, caches per station, and maps unknown stations to 404; upstream failures and body timeouts return 502. The reduced preview response keeps `km` nullable (`number` or `null`).

The Worker is bound to `wasserspiegel.info/api/preview*` with an exact `/api/preview` pathname guard because Cloudflare routes without a trailing wildcard do not match query strings. Pages preview deployments (`*.wasserspiegel.pages.dev`) do not have the Worker route, so they can exercise direct station search only when the API CORS allowlist includes that preview origin, while preview selection returns Pages HTML there. Use `task site:dev` or the deployed custom domain (`https://wasserspiegel.info`) to verify station selection end to end.

## Prerequisites

- Node.js 22.19 or newer.
- Cloudflare CLI 1.0 or newer (`npm install --global cf`). This repository pins `cf` 1.2.0, so `cf` runs the pinned copy from the project.
- Cloudflare login: `cf auth login`.

## Local development

Build the local static output and stage it in `_build/site/`:

```sh
task site:build
```

Run the full local stack with the preview Worker:

```sh
task site:dev
```

This starts the Worker with `cf dev` on port 8787, waits for `/api/preview`, and serves the built site with a small Node static server on port 8788 that proxies `/api/preview` to the Worker. Open `http://127.0.0.1:8788/` for German, `http://127.0.0.1:8788/en/` for English, `http://127.0.0.1:8788/karte/` for the German map, or `http://127.0.0.1:8788/en/map/` for the English map. Stopping the command stops both processes.

The local map pages call the production API directly. `http://127.0.0.1:8788` and `http://localhost:8788` are in the API's default CORS allowlist, so live map data works locally without a proxy. The local static server does not proxy the map API.

Run either side separately if needed:

```sh
task worker:dev   # cf dev in worker/ on port 8787
task worker:test  # Node tests for the Worker
task site:test    # Node tests for the static pages and link states
```

The `site:build` output is for local development and preview. Cloudflare Pages serves the committed `site/` directory directly.

## Map pages

`/karte/` and `/en/map/` show the bundled Germany geometry (`site/map-data.json`) with live stations from the public API:

- Map interaction: pointer-drag pan, mouse-wheel and button zoom (`1..14`), reset, marker selection, legend, and a dismissible station card with level, 1-day change, and trend/level/range status. Touch uses `touch-action: pan-y` so vertical page scrolling is not trapped.
- Data and errors: loading, error-with-retry for geometry or overview failures, and an empty state when no station has coordinates.
- Accessible alternative: a collapsed station list sorted by river then name that selects the same station card by keyboard.
- Localization: all map interface strings live in `site/map.js` for German and English, selected from the page language.

Geometry source and attribution: `site/map-data.json` is extracted from the Sailfish app's `../sailfish-app/qml/data/germany-map.json` with the station snapshot removed. Retained geometry is Natural Earth (outline and populated places) and OpenStreetMap river data (© OpenStreetMap contributors, ODbL); the attribution is stored in the file and shown in localized form on the map page. Refresh it manually by re-extracting `bbox`, `outline`, `rivers`, `cities`, and `generated_at` from that source if the basemap changes.

The map page depends on API CORS for the public stations and map GET routes (see `wasserspiegelinfo/wasserspiegel-api` issue #39, implemented and deployed). `https://wasserspiegel.info`, `http://127.0.0.1:8788`, and `http://localhost:8788` are allowed by default. Cloudflare Pages preview deployments such as `*.wasserspiegel.pages.dev` are not in the default allowlist; add a preview origin through the API's `CORS_ALLOWED_ORIGINS` if live map data is needed on a preview deployment.

## Tests

```sh
task site:test
task worker:test
task test
task lint
```

`task test` and `task lint` remain the existing TRMNL plugin checks.

## Cloudflare Pages setup

Create the Pages project once, connected to the GitHub repository with `site` as the output directory and no build command:

```sh
cf pages create \
  --name wasserspiegel \
  --production-branch main \
  --source-type github \
  --source-config-owner wasserspiegelinfo \
  --source-config-repo-name wasserspiegel \
  --source-config-production-branch main \
  --source-config-production-deployments-enabled true \
  --source-config-preview-deployment-setting all \
  --build-config-destination-dir site
```

The Cloudflare Pages GitHub app must be installed on the `wasserspiegelinfo/wasserspiegel` repository before source connection succeeds. If `cf pages source connect` returns error `8000011`, install or reinstall the Cloudflare Pages GitHub integration in the Cloudflare dashboard and retry.

Attach the custom domain and point the apex at Pages:

```sh
cf pages domains create wasserspiegel --name wasserspiegel.info

cf dns records create -z wasserspiegel.info --body '{
  "type": "CNAME",
  "name": "wasserspiegel.info",
  "content": "wasserspiegel.pages.dev",
  "ttl": 1,
  "proxied": true,
  "comment": "Cloudflare Pages wasserspiegel"
}'
```

After the project is connected, Cloudflare Pages builds and releases `site/` when `main` is updated. Feature branches get preview deployments. To trigger a production deployment from the current `main` branch manually:

```sh
task site:deploy
```

`task site:deploy` runs `cf pages deployments create wasserspiegel --branch main`, so commit and push the `site/` changes first.

## Cloudflare Worker setup

The preview Worker is configured in `worker/cloudflare.config.ts` with the route `wasserspiegel.info/api/preview*`. The trailing wildcard is required so requests with `?station=<slug>` reach the Worker; the Worker guards the exact `/api/preview` pathname and returns 404 JSON for other matched paths. After deploying, verify `https://wasserspiegel.info/api/preview` and `https://wasserspiegel.info/api/preview?station=rhein-mannheim` both return JSON rather than Pages HTML.

Validate the Worker build without uploading:

```sh
cd worker
cf deploy --dry-run
```

Deploy it:

```sh
task worker:deploy
```

The Worker route needs the `wasserspiegel.info` zone and proxied DNS for the domain. Pages owns the page routes; the Worker handles only the exact `/api/preview` pathname under the `/api/preview*` route binding.

## Store links

The TRMNL recipe, Sailfish OS, and Android links live in `site/config.js`:

```js
export const STORE_LINKS = {
  trmnl: "",
  sailfish: "",
  android: "",
};
```

Fill a slot with its live HTTP(S) URL when the listing exists. Empty, placeholder, or invalid values render as visible "Bald verfügbar" / "Coming soon" text instead of dead links. Redeploy after editing.

## Rollback

- Pages: roll back to the previous successful deployment with `cf pages deployments list --project-name wasserspiegel` and `cf pages deployments rollback <deployment-id> --project-name wasserspiegel`, or revert the commit on `main`.
- Worker: redeploy the previous Worker version or remove the `wasserspiegel.info/api/preview*` route to fall back to Pages. Roll back Pages first, then the Worker if needed.
- The TRMNL plugin and API are not changed by these deployments.
