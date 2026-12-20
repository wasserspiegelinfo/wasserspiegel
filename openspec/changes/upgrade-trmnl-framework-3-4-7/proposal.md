# Proposal

## Why

The Wasserspiegel plugin is pinned to TRMNL Framework `2.3.7`, three major versions behind the current `3.4.7`. Framework 3.x changed the 1-bit grayscale dither scale, switched the default pixel-font bundle, deprecated numbered border levels, and added theme-ready paint, adaptive charts, and adaptive icons. Following the 3.4 upgrade and enhancement guides keeps the plugin maintainable and consistent across TRMNL devices, themes, and color modes.

## What Changes

- Bump the framework version from `2.3.7` to `3.4.7` in `src/settings.yml` and in the hosted TRMNL plugin setting.
- Apply the Framework 3.x upgrade guidance to `src/full.liquid`:
  - replace deprecated numbered border level `border--h-5` with the documented shade step (`border--h-45`);
  - replace the legacy `bg--gray-5` swatch with a documented v3 grayscale step that preserves the intended mid-gray look;
  - adopt the Framework 3.4 default TRMNL pixel font bundle (the implicit default changed from Classic in 3.1);
  - replace hardcoded visual styling where framework utilities exist (for example `style="border-radius: 20px"` → `rounded--full`);
  - mark the monochrome title-bar icon with `image--adaptive` so it follows the active theme.
- Adopt the Framework 3.4 enhancement guidance for the chart:
  - load the TRMNL-hosted pinned Highcharts 12.3.0 assets (`trmnl.com/js/highcharts/12.3.0/...`);
  - migrate the chart to `TRMNLCharts.watch()` with `TRMNLCharts.options()`, `merge()`, `series()`, and `TRMNLPaint.px()`, removing hardcoded `#000000` colors and fixed chart styling hacks;
  - ensure the chart rebuilds for device, scale, dark mode, and theme changes.
- Extend `trmnlp test` coverage for the upgraded framework, including theme and dark-mode renders, and verify previews on `og_plus` and `v2` through local Chrome DevTools and hosted TRMNL screenshots.

## Capabilities

### New Capabilities

- `trmnl-framework`: Framework version pinning, v3 markup conformance, and theme/device-adaptive chart and icon rendering for the Wasserspiegel plugin.

### Modified Capabilities

None.

## Impact

- `src/settings.yml`
- `src/full.liquid`
- `tests/plugin_spec.rb`
- Hosted TRMNL plugin `Wasserspiegel` (framework version and `markup_full`)
- No API, data, Taskfile, or backend changes. No layout redesign or new view sizes.
