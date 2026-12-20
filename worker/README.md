# Preview Worker

Small Cloudflare Worker that serves `GET /api/preview` for the landing page. It fetches the fixed `rhein-mannheim` summary from `api.wasserspiegel.info`, validates and reduces the response, and caches successful results for 300 seconds.

## Prerequisites

- Node.js 22.19 or newer.
- Cloudflare CLI 1.0 or newer (`npm install --global cf`). This project pins `cf` 1.2.0 in `worker/package.json`, so the global `cf` command runs the project copy inside `worker/`.
- A Cloudflare login for deploys: `cf auth login`.

Install the project dependencies once:

```sh
cd worker
npm install
```

## Local development

From the repository root:

```sh
task worker:dev
```

Or from `worker/` directly:

```sh
cf dev -- --port 8787
```

The Worker listens on `http://localhost:8787` and serves `/api/preview`. The project uses the Cloudflare Vite plugin as the `cf dev` implementation; no Wrangler configuration or commands are used.

## Tests

```sh
task worker:test
```

The tests use Node's built-in test runner with mocked upstream responses and a fake Cache API.

## Validate and deploy

Run a build and deploy check without uploading:

```sh
cd worker
cf deploy --dry-run
```

Deploy the Worker, including the `/api/preview` route declared in `cloudflare.config.ts`:

```sh
task worker:deploy
```

The route `wasserspiegel.info/api/preview` requires the `wasserspiegel.info` zone and the Pages custom domain to be active first. Roll back by redeploying the previous Worker version.
