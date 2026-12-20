# Design

## Context

See `proposal.md` for motivation. The hosted TRMNL private plugin `Wasserspiegel` uses the `polling` strategy and a single `markup_full` template (framework 2.3.7). It has no `transform_js`, custom fields, or polling headers; TRMNL polls one URL and exposes the JSON response directly as merge variables.

The repo currently has a custom local preview: `templates/station.liquid` with `{% layout %}`/`{% render %}` includes, a liquidjs CLI render into `static/station.html`, and a Taskfile that curls a station endpoint. `trmnlp` instead expects a plugin project at the repo root (`src/full.liquid`, `src/settings.yml`, `.trmnlp.yml`, `tests/*_spec.rb`), renders Liquid as a TRMNL view fragment inside the framework page, and provides `serve`, `build`, `lint`, and RSpec-based `test` with mocked HTTP and a fixed clock.

The public Wasserspiegel API exposes `GET /api/v1/stations/{id}/summary?period=P10D` without authentication. Compared with the old response, only four template paths change: station name/water/km and the observation array. The current level and trend paths are unchanged.

## Goals / Non-Goals

**Goals:**
- Move the hosted plugin and local preview to the new API with the smallest data-shape change.
- Make `src/full.liquid` the canonical markup source shared by local tooling and the hosted plugin.
- Replace the custom liquidjs preview with `trmnlp serve`/`build`/`lint`/`test` and mocked API tests.
- Keep the existing screen layout, wording, and Highcharts behavior unchanged.

**Non-Goals:**
- Redesigning the screen or adding new API fields such as `characteristic_values` or `navigation_state`.
- Adding multi-station selection, custom plugin fields, or a transform script.
- Adding `trmnlp` login/push, snapshots, or a GitHub Actions workflow in this change; hosted updates stay on TRMNL MCP.

## Decisions

- **Poll the summary endpoint directly with an explicit `period=P10D`.** The new response shape is already close enough to the existing template, so a `transform_js` shim would add a second place to maintain field mapping. Explicit `P10D` keeps the chart's "last 10 days" label guaranteed even if the API default changes.
- **Use the station slug `rhein-mannheim`.** It is the stable API identifier for the station currently addressed by the old UUID; the UUID remains available under `station.external_ids`. A UUID lookup endpoint does not exist in the new API.
- **Adopt trmnlp's canonical layout and remove the custom liquidjs preview.** Maintaining two renderers would let preview output drift from what TRMNL renders. trmnlp wraps `src/full.liquid` in the framework page itself, so the template becomes a view fragment with the inline title bar matching hosted `markup_full`, with no `{% layout %}` or partial includes. The old `templates/`, static output, and npm preview dependencies are removed.
- **Keep `src/settings.yml` for local dev/test and publish hosted changes through TRMNL MCP.** It mirrors the hosted polling settings (new URL, `polling_verb: get`, `framework_version: 2.3.7`, `refresh_interval: 360`, no dark mode/padding). No plugin setting `id` is added and `trmnlp push` is not used, because login credentials for `trmnlp` are outside this workflow and a push without an id would create a duplicate plugin.
- **Use a self-contained `bin/trmnlp` launcher and wrap it in the root Taskfile.** The launcher uses a local gem when available and otherwise runs the pinned `trmnl/trmnlp:v0.35.3` image via `nerdctl` (preferred) or `docker`, so contributors do not need a global install and local results stay repeatable. Taskfile exposes `dev`, `build`, `lint`, `test`, and `review`; the `templates/Taskfile.yml` include is removed.
- **Test with `trmnlp test` and canned new-API summaries, not live requests.** Specs render `full` on `og_plus` and `v2` with `mocks:` so runs are deterministic and work offline from the API, asserting visible station values, chart points, and no overflow/page problems. A second case omits `p1d`/`p3d` to cover the missing-trend behavior. Pixel snapshots are skipped because they vary by OS fonts.
- **Keep the existing full-width layout and Highcharts chart.** Only bind `water_level.observations` in the loop instead of `water_level.measurements`; no visual regressions or framework migration are needed.

## Risks / Trade-offs

- [Hosted polling URL update fails or is left stale] → Verify with TRMNL `IntegrationsShowTool` and a data refresh after writing settings.
- [Markup write breaks the screen] → TRMNL versions each markup write; validate with a rendered screenshot and restore the previous version if needed.
- [Missing `p1d`/`p3d` trend omits data] → Liquid renders an empty value and the rest of the screen remains valid; covered by a spec scenario and test.
- [Highcharts CDN scripts blocked in trmnlp's test browser] → Verify chart rendering in `trmnlp test`; if the test proxy blocks CDN assets, add a local `asset_overrides` entry or assert the generated chart data/series without page errors.
- [Accidental `trmnlp push` creates a duplicate hosted plugin] → No `id` is configured; hosted updates remain a TRMNL MCP task and local commands are documented as dev/test only.
- [TRMNL preview fetches the live API with a large observation array] → The old response carried the same count (about 960 points), so payload size is comparable; confirm rendering still completes in preview.
- [Old endpoint still in use by other clients] → Out of scope for this repo; this change only migrates the Wasserspiegel TRMNL plugin and local tooling.

## Migration Plan

1. Convert the repo to the trmnlp layout, update markup bindings and settings, and remove superseded preview files.
2. Add mocked trmnlp specs; run `trmnlp lint`, `trmnlp test`, `trmnlp build`, and `trmnlp serve` to verify local dev/test.
3. Publish the updated `markup_full` and polling URL via TRMNL MCP, refresh plugin data, and verify preview/screenshots.
4. Rollback: revert the repo changes in git; restore the previous `markup_full` version through TRMNL version history and set the polling URL back if needed.
