# Design

## Context

See `proposal.md` for motivation. The plugin is pinned to Framework `2.3.7` in `src/settings.yml` and on the hosted TRMNL plugin. Its markup uses `border--h-5`, `bg--gray-5`, inline `border-radius`, a fixed-height Highcharts chart loaded from `code.highcharts.com` with hardcoded black axis/series colors, a custom `<style>` overflow workaround, and a plain `image` title-bar icon.

A temporary `trmnlp` check against Framework `3.4.7` already passes lint and the existing tests, confirming documented 2.x classes still render. The upgrade work is therefore conformance and enhancement against the 3.4 docs rather than fixing broken tests. Relevant guide findings:

- 3.1 changed the 1-bit dither lightness scale and changed the default pixel-font bundle from Classic to TRMNL.
- 3.x deprecates numbered border levels (`border--h-1`…`7`) in favor of shade steps (`10`–`75`).
- 3.4's enhancement guide recommends theme-ready markup using framework utilities and colors, `image--adaptive` for monochrome icons, and `TRMNLCharts` for adaptive Highcharts rendering.
- 3.4 chart examples pin Highcharts assets on `trmnl.com/js/highcharts/12.3.0/` and use `TRMNLCharts.watch()`, `options()`, `merge()`, `series()`, and `TRMNLPaint.px()`.

## Goals / Non-Goals

**Goals:**
- Pin the repo and hosted plugin to Framework `3.4.7`.
- Bring the screen markup onto documented v3.4 border, shade, typography, and theme-ready utilities.
- Make the title-bar icon and chart adapt to device, dark mode, and themes using the 3.4 runtime helpers.
- Expand `trmnlp` tests and verify the visual result locally (Chrome DevTools) and on hosted TRMNL previews.

**Non-Goals:**
- Redesigning the screen layout, data fields, or wording.
- Adding half/quadrant views, mashups, custom themes, or custom fonts.
- Changing the API endpoint, polling strategy, or Taskfile workflow.
- Requiring `trmnlp push` or changing the hosted publishing flow.

## Decisions

- **Adopt the Framework 3.4 default TRMNL pixel font bundle.** Framework 3.1 switched the implicit low-density default from Classic (Nico/BlockKie) to TRMNL (TRMNL12/16/21). Keeping the upgrade clean means accepting the documented 3.4 default and verifying legibility/overflow in screenshots rather than pinning Classic; if the visual change is unacceptable, an explicit Classic wrapper can be revisited separately.
- **Map legacy utilities to documented v3 equivalents, not deprecated aliases.** Replace `border--h-5` with `border--h-45` per the enhancement guide's border example, replace `bg--gray-5` with `bg--gray-45` (the closest documented 10–75 mid-gray step), and replace inline `style="border-radius: 20px"` with `rounded--full`. Keep the visual layout and proportions intact.
- **Use TRMNL-hosted pinned Highcharts 12.3.0 and `TRMNLCharts`.** Load `highcharts.js`, `highcharts-more.js`, and `pattern-fill.js` from `https://trmnl.com/js/highcharts/12.3.0/` and build the chart inside `TRMNLCharts.watch()` with `TRMNLCharts.merge(TRMNLCharts.options({ el }), ...)`. Resolve height, spacing, line width, and label offsets with `TRMNLPaint.px()` and the series paint with `TRMNLCharts.series(0, 1, { el })`. Remove hardcoded `#000000` colors, fixed axis font styles, and the custom overflow style block; verify chart overflow/readiness in tests and browser.
- **Keep the unique `append_random` chart id.** `TRMNLCharts.watch()` needs the same element/id across rebuilds, and a unique id avoids mashup collisions as required by `trmnlp lint`.
- **Mark the title-bar icon `image--adaptive`.** The TRMNL mark is a monochrome silhouette, so it should follow theme and dark-mode paint. Verify it recolors in local preview; if the current host URL is not CORS-readable for CSS masking, use the TRMNL-hosted icon URL that is.
- **Test themes and dark mode by rendering separate views.** Extend `tests/plugin_spec.rb` with `trmnlp.render(theme: ...)` cases for all three built-in themes and `dark_mode: true`, asserting values, chart points, no overflow, no leaked text, and no page problems. Live theme/dark-mode switching and chart rebuild are checked interactively in Chrome DevTools.

## Risks / Trade-offs

- [Visual font change from Classic to TRMNL pixels] → Capture local and hosted screenshots on `og_plus` and `v2`; adjust spacing only if values or labels clip. Roll back via previous framework version/markup version if needed.
- [Shade/border visual drift from v2 to v3 dither scale] → Use documented replacement steps and compare before/after previews on 1-bit and 2-bit devices.
- [`TRMNLCharts` rebuild timing vs screenshot readiness] → Verify chart points in `trmnlp test`, wait for chart rendering in browser checks, and confirm `window.TRMNL_PLUGINS_READY` settles before screenshots.
- [External chart assets unavailable in test/preview] → TRMNL-hosted Highcharts is the documented source; if the test browser cannot load it, use `asset_overrides` or a local fixture for tests while keeping the hosted URL in production markup.
- [Adaptive icon not recoloring due CORS] → Check computed rendering under a theme/dark mode and switch to a CORS-readable TRMNL-hosted icon URL if needed.
- [Hosted update takes effect only on next render] → Refresh plugin data/preview after writing settings and markup; verify hosted `IntegrationsShowTool` reports `3.4.7` and screenshots show the new chart/font.

## Migration Plan

1. Update repo settings, markup tokens, adaptive icon, and TRMNLCharts implementation; run lint, tests, and build.
2. Verify local preview with Chrome DevTools across devices, themes, dark mode, and chart rebuild behavior.
3. Push updated `markup_full` and set hosted framework version to `3.4.7` through TRMNL MCP; refresh data and capture hosted previews.
4. Rollback: revert git changes, restore the previous hosted markup version through TRMNL version history, and set hosted `framework_version` back to `2.3.7` if needed.
