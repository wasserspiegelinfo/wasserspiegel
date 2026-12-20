# Proposal

## Why

The TRMNL plugin still polls the retired Fermyon deployment (`wasserspiegel-hnhptksa.fermyon.app`) using the old station UUID response format. The maintained Wasserspiegel API now serves the same station data at `https://api.wasserspiegel.info/` with a new response shape, so the plugin must move before the old endpoint disappears. The current one-off liquidjs/Taskfile preview cannot test the plugin against TRMNL's renderer, so local development should move to the upstream `trmnlp` tool at the same time.

## What Changes

- Point the TRMNL plugin polling URL at `https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D`.
- Update the Liquid markup to read the new API fields:
  - `station.longname` → `station.name`
  - `station.water.longname` → `station.water`
  - `station.km` → `station.location.km`
  - `water_level.measurements` → `water_level.observations`
  - Keep current level (`water_level.latest.value`) and `p1d`/`p3d` trends as-is.
- Convert this repo into a `trmnlp` plugin project: add `.trmnlp.yml`, `bin/trmnlp`, `src/full.liquid`, and `src/settings.yml`; replace the old `templates/` + liquidjs static preview with `trmnlp serve`/`build`; update the root Taskfile and gitignore; remove superseded layout partials, generated static output, and npm preview tooling.
- Add `tests/plugin_spec.rb` using mocked new-API summaries to validate rendered fields, trends, chart observations, and missing-trend handling on `og_plus` and `v2` through `trmnlp test`, and run `trmnlp lint`.
- Publish the updated markup and polling URL to the hosted TRMNL plugin (via TRMNL MCP) and verify the rendered screen.

## Capabilities

### New Capabilities

- `trmnl-plugin`: TRMNL plugin polling source, markup bindings, and trmnlp-based local development, testing, and preview for the Wasserspiegel station screen.

### Modified Capabilities

None.

## Impact

- New: `.trmnlp.yml`, `bin/trmnlp`, `src/full.liquid`, `src/settings.yml`, `tests/plugin_spec.rb`
- Updated: `Taskfile.yml`, `.gitignore`
- Removed: `templates/`, `static/station.html`, `package.json`, `package-lock.json`
- Hosted TRMNL plugin `Wasserspiegel` (polling URL and `markup_full`)
- No API, backend, or npm dependency changes; the API is read-only and public.
