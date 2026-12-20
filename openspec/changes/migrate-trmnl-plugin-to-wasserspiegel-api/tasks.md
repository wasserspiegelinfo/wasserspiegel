# Tasks

## 1. Convert repo to a trmnlp plugin project

- [x] 1.1 Add `.trmnlp.yml` (watch `src` and `.trmnlp.yml`) and a self-contained `bin/trmnlp` launcher with a pinned image and nerdctl/docker fallback; update `.gitignore` to ignore `_build/` and `report/`; verify `bin/trmnlp version` succeeds using a local gem or the container fallback.
- [x] 1.2 Create `src/full.liquid` from the current full-screen markup with the new API bindings (`station.name`, `station.water`, `station.location.km`, `water_level.observations`) and inline title bar matching hosted `markup_full`; add `src/settings.yml` with polling strategy, the new summary URL, `polling_verb: get`, `framework_version: 2.3.7`, `refresh_interval: 360`, no dark mode, and no screen padding; verify `bin/trmnlp lint` passes and grep finds no legacy field names or Fermyon URL.
- [x] 1.3 Remove superseded `templates/`, `static/station.html`, `package.json`, and `package-lock.json`; update root `Taskfile.yml` to drop the `templates/Taskfile.yml` include and define `dev`, `build`, `lint`, and `test` tasks wrapping `bin/trmnlp`; verify `task lint` and `task build` succeed.

## 2. Add trmnlp local dev and tests

- [x] 2.1 Add `tests/plugin_spec.rb` with a mocked new-API summary fixture (`station` name/water/location, `water_level` latest, `p1d`/`p3d` trends, and `observations`); render the full view on `og_plus` and `v2` and assert the station values, trends, and chart points render without overflow or page problems; verify `bin/trmnlp test` passes.
- [x] 2.2 Add a test whose mocked summary omits `water_level.trend.p1d` and `p3d`; assert the screen still shows the current level without leaked values or page errors; verify `bin/trmnlp test` passes.
- [x] 2.3 Run `bin/trmnlp lint` and start `bin/trmnlp serve`; verify `http://localhost:4567/full` shows populated live API values and chart, then stop the server.

## 3. Migrate hosted TRMNL plugin

- [x] 3.1 Update the hosted `markup_full` via TRMNL `MarkupsWriteTool` from `src/full.liquid`; verify with `MarkupsReadTool` that new bindings exist and legacy bindings are gone.
- [x] 3.2 Update the plugin `polling_url` via TRMNL `IntegrationsWriteSettingsTool` to `https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D`; verify `IntegrationsShowTool` reports strategy `polling` and the new URL.
- [x] 3.3 Refresh plugin data via TRMNL `IntegrationsRefreshDataTool` (poll `AsyncResultTool` if needed); verify merge variables include non-empty `station.name`, `station.water`, `station.location.km`, `water_level.latest.value`, `p1d`/`p3d` trends, and `water_level.observations`.
- [x] 3.4 Render a TRMNL preview via `MarkupsScreenshotTool` for `og_plus` and `v2`; verify the screenshots show populated station fields, water-level values, and a visible 10-day chart curve.

## 4. End-to-end check

- [x] 4.1 Run `bin/trmnlp lint` and `bin/trmnlp test`; verify the repo and hosted settings contain no legacy Fermyon polling URL or old response field names, and that local rendered values agree with the live API summary response and TRMNL merge variables.
