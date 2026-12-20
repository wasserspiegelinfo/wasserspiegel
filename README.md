# Wasserspiegel

Current water levels for German rivers, built from the open PEGELONLINE network.

This repository contains the public landing page at [wasserspiegel.info](https://wasserspiegel.info/) and the Wasserspiegel TRMNL plugin.

## Repository contents

- `src/` and `tests/`: TRMNL plugin markup, station settings, and plugin tests.
- `site/`: static bilingual landing page (`/` German, `/en/` English) deployed to Cloudflare Pages.
- `worker/`: Cloudflare Worker serving `GET /api/preview` for the landing page.
- `bin/`: local launchers for the TRMNL preview and the landing page stack.
- `openspec/`: change proposals, specifications, and planning artifacts.

## Quick start

Prerequisites: [Task](https://taskfile.dev), Node.js 22.19 or newer, and either the `trmnlp` gem or a container engine (`nerdctl` or `docker`) for the plugin preview. Deployments use the Cloudflare CLI `cf` 1.2, pinned in `package.json`.

```sh
task --list
```

### TRMNL plugin

```sh
task dev    # local TRMNL plugin preview
task build  # build static preview files into _build/
task lint   # lint the plugin
task test   # run the plugin test suite
```

### Landing page

```sh
task site:build  # stage static files into _build/site
task site:dev    # serve the page and preview Worker at http://127.0.0.1:8788/
task site:test   # run landing page tests
task site:deploy # trigger a Cloudflare Pages deployment from main
```

The German page is at `http://127.0.0.1:8788/` and the English page is at `http://127.0.0.1:8788/en/`. See [`site/README.md`](site/README.md) for Cloudflare Pages setup, DNS, and store-link configuration.

### Preview Worker

```sh
task worker:dev    # run Worker locally with cf dev on port 8787
task worker:test   # run Worker tests
task worker:deploy # deploy Worker and /api/preview route with cf
```

See [`worker/README.md`](worker/README.md) for Worker configuration, caching, and deployment details.

## Data

The public API at `https://api.wasserspiegel.info` serves station data and ten-day summaries collected from Germany's PEGELONLINE network:

- `GET https://api.wasserspiegel.info/api/v1/stations`
- `GET https://api.wasserspiegel.info/api/v1/stations/{station_id}/summary?period=P10D`

The TRMNL plugin polls the summary endpoint for the selected station. The landing page preview uses the same endpoint for `rhein-mannheim` through the `/api/preview` Worker.

## Deployment

- Landing page: Cloudflare Pages project `wasserspiegel`, connected to this repository with output directory `site` and no build command. Pushes to `main` release the page; feature branches get preview deployments.
- Preview Worker: `wasserspiegel-preview`, deployed with `cf deploy` from `worker/`. Its route `wasserspiegel.info/api/preview` is declared in `worker/cloudflare.config.ts`.
- Apex DNS: proxied CNAME `wasserspiegel.info` to `wasserspiegel.pages.dev`.

Store links for the TRMNL recipe, Sailfish OS app, and Android app are placeholders in `site/config.js` until the listings are published.
