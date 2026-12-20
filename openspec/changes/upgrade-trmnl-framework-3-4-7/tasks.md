# Tasks

## 1. Upgrade framework version and markup

- [x] 1.1 Set `framework_version: 3.4.7` in `src/settings.yml`; verify the file reports `3.4.7` and `task lint` still passes.
- [x] 1.2 Update `src/full.liquid` to documented Framework 3.4 utilities: replace `border--h-5` with a v3 shade step (`border--h-45`), replace `bg--gray-5` with a documented v3 grayscale step (`bg--gray-45`), replace inline `border-radius` with `rounded--full`, and add `image--adaptive` to the title-bar icon; verify `task lint` passes and grep finds no deprecated numbered border or legacy gray classes.
- [x] 1.3 Replace the chart in `src/full.liquid` with the Framework 3.4 documented pattern: load TRMNL-hosted Highcharts 12.3.0 assets, build inside `TRMNLCharts.watch()` using `TRMNLCharts.options()`, `merge()`, `series()`, and `TRMNLPaint.px()`, keep the unique `append_random` id, and remove hardcoded black chart colors and the custom overflow style block; verify `task lint` passes and `task build` renders the chart.

## 2. Extend automated tests and local verification

- [x] 2.1 Update `tests/plugin_spec.rb` chart assertions for the `TRMNLCharts` implementation while keeping the mocked API data; verify `task test` passes on `og_plus` and `v2` with one plotted point per observation.
- [x] 2.2 Add mocked render tests for the built-in themes (`black-and-yellow`, `dark`, `white-and-red`) and dark mode, asserting station values, chart points, no overflow, no leaked text, and no page problems; verify `task test` passes.
- [x] 2.3 Run `task dev` and inspect the local preview with Chrome DevTools on `og_plus` and `v2`: verify new TRMNL pixel fonts, values and chart remain legible, switching theme/dark mode rebuilds the chart, the title-bar icon recolors, and the console has no page problems; then stop the server.

## 3. Publish to the hosted TRMNL plugin

- [x] 3.1 Update the hosted `markup_full` from `src/full.liquid` via TRMNL `MarkupsWriteTool`; verify with `MarkupsReadTool` that deprecated classes, hardcoded chart colors, and the old overflow style are gone.
- [x] 3.2 Update hosted `framework_version` to `3.4.7` via TRMNL `IntegrationsWriteSettingsTool`; verify `IntegrationsShowTool` reports framework version `3.4.7` and strategy `polling`.
- [x] 3.3 Refresh hosted data if needed and capture `MarkupsScreenshotTool` previews for `og_plus` and `v2`; verify populated station values, the visible adaptive chart, and legible title bar/fonts.

## 4. End-to-end check

- [x] 4.1 Run `task lint`, `task test`, and `task build`; verify no legacy `border--h-5`, `bg--gray-5`, hardcoded chart colors, or framework version `2.3.7` remain in active plugin sources or hosted settings, and that local rendered values match the API summary and hosted preview.
