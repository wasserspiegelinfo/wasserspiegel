# Preview Worker

Small Cloudflare Worker that serves `GET /api/preview` for the landing page. It fetches a station summary from `api.wasserspiegel.info`, validates and reduces the response, and caches successful results per station for 300 seconds.

## Behavior

- `GET /api/preview` returns the reduced preview for the default station `rhein-mannheim`.
- `GET /api/preview?station=<slug>` returns the reduced preview for that station.
- The optional `station` parameter must appear at most once, be non-empty, at most 64 characters, and match lowercase station slug syntax (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) after URL decoding. Invalid, duplicate, overlong, path-like, URL-like, or whitespace values return `400` JSON `{ "error": "invalid_station" }` with `cache-control: no-store` before any cache lookup or upstream call.
- The Worker builds the upstream URL from the fixed API host/path plus the validated slug and never accepts a caller-supplied URL or path. Successful responses are cached under a per-station key so stations cannot collide.
- Reduced station data keeps `km` nullable (`station.km` is a finite number or `null`) because some collectable stations have no river kilometre.
- The 5-second abort timeout covers both the upstream request and reading/parsing its response body; a stalled body returns `502`.
- Upstream `404` returns `404` JSON `{ "error": "station_not_found" }` with `no-store`. Other upstream errors, timeouts, malformed JSON, or invalid reduced data return `502` JSON `{ "error": "upstream_unavailable" }` with `no-store`.
- Non-GET methods return `405` JSON `{ "error": "method_not_allowed" }` with `allow: GET`.
- Only the exact pathname `/api/preview` is handled; other paths matched by the route return `404` JSON `{ "error": "not_found" }`.

## Prerequisites

- Node.js 22.19 or newer.
- Cloudflare CLI 1.0 or newer (`npm install --global cf`). This project pins `cf` 1.4.0 in `worker/package.json`, so the global `cf` command runs the project copy inside `worker/`.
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

The tests use Node's built-in test runner with mocked upstream responses and a fake Cache API. They cover default and selected stations, parameter validation without upstream access, nullable `km`, unknown stations, per-station caching, stalled response bodies, pathname guarding, and existing error/method cases.

## Validate and deploy

Run a build and deploy check without uploading:

```sh
cd worker
cf deploy --dry-run
```

Deploy the Worker, including the `/api/preview*` route declared in `cloudflare.config.ts`:

```sh
task worker:deploy
```

The route `wasserspiegel.info/api/preview*` requires the `wasserspiegel.info` zone and the Pages custom domain to be active first. The trailing wildcard is required because Cloudflare routes match the path without the query string: an exact `/api/preview` route serves bare requests from the Worker but falls through to Pages HTML for `/api/preview?station=...`. After deploying, verify both `https://wasserspiegel.info/api/preview` and `https://wasserspiegel.info/api/preview?station=rhein-mannheim` return reduced JSON (not HTML), and that a different `station` returns its own data. Deploy the Worker before the landing page and roll back the landing page first if needed.
