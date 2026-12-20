# Landing page

Static bilingual landing page for `wasserspiegel.info`. German is served at `/` and English at `/en/`. The page has no framework and no build step: `site/` is the complete static output.

The live TRMNL preview calls same-origin `/api/preview`, which is served by the Worker in `../worker/`.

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

This starts the Worker with `cf dev` on port 8787, waits for `/api/preview`, and serves the built site with a small Node static server on port 8788 that proxies `/api/preview` to the Worker. Open `http://127.0.0.1:8788/` for German or `http://127.0.0.1:8788/en/` for English. Stopping the command stops both processes.

Run either side separately if needed:

```sh
task worker:dev   # cf dev in worker/ on port 8787
task worker:test  # Node tests for the Worker
task site:test    # Node tests for the static pages and link states
```

The `site:build` output is for local development and preview. Cloudflare Pages serves the committed `site/` directory directly.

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

The preview Worker is configured in `worker/cloudflare.config.ts` with the route `wasserspiegel.info/api/preview`.

Validate the Worker build without uploading:

```sh
cd worker
cf deploy --dry-run
```

Deploy it:

```sh
task worker:deploy
```

The Worker route needs the `wasserspiegel.info` zone and proxied DNS for the domain. Pages owns the page routes; the Worker handles only `/api/preview`.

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
- Worker: redeploy the previous Worker version or remove the `wasserspiegel.info/api/preview` route to fall back to Pages.
- The TRMNL plugin and API are not changed by these deployments.
