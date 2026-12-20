# Tasks

## 1. Configure station selection and recipe metadata

- [x] 1.1 In `src/settings.yml`, add a required `station_id` string custom field defaulting to `rhein-mannheim` with help text/link explaining how to find a station slug, and change `polling_url` to `https://api.wasserspiegel.info/api/v1/stations/{{ station_id }}/summary?period=P10D`; verify `task lint` passes and the URL interpolation is present.
- [x] 1.2 In `src/settings.yml`, add a 100+ word `author_bio` field with credits and the public GitHub link `https://github.com/wasserspiegelinfo/wasserspiegel` as contact, add a 100+ word `recipe_overview`, keep `description: 'Current levels for German rivers'`, and remove the `author_contact_method` ignore from `.trmnlp.yml`; verify `task lint` passes without any lint ignores and both prose fields meet their word minimums.

## 2. Make screens public-safe and add compact views

- [x] 2.1 Update `src/full.liquid` to remove the hardcoded `80` / `from sealevel` item, let the station header fill the freed row space, and replace the title-bar device friendly ID with station context (`station.water`); verify `task lint` passes and `grep` finds no `from sealevel` or `trmnlp.device.friendly_id`.
- [x] 2.2 Add `src/half_horizontal.liquid`, `src/half_vertical.liquid`, and `src/quadrant.liquid` with compact framework layouts showing station name/water and current level/trends, each with an adaptive title bar and no Highcharts chart; verify `task lint` passes and `task build` renders populated content for all four views.
- [x] 2.3 Guard the full chart and any missing Liquid values/empty views so the API returning `{}`, HTTP 500, or a network failure renders without page problems or leaked values; verify this through the publishable recipe API-failure tests added in group 3.

## 3. Add publishable recipe tests and verify locally

- [x] 3.1 Update `tests/plugin_spec.rb` to define default `custom_fields` (`station_id: rhein-mannheim`) and include `it_behaves_like 'a publishable recipe'` with the mocked summary response; add a test confirming a custom `station_id` changes the polling URL; verify `task test` passes all views, TRMNL OG/X orientations, dark mode, API failures, and field options.
- [x] 3.2 Run `task lint`, `task test`, and `task build`; use `task dev` with Chrome DevTools to inspect all four local views, confirming populated station data, no overflow/console problems, and clean recipe previews; stop the server.

## 4. Sync hosted plugin and prepare publication

- [x] 4.1 Write the updated `markup_full`, `markup_half_horizontal`, `markup_half_vertical`, and `markup_quadrant` to the hosted plugin via TRMNL MCP; verify `MarkupsListSizesTool` reports all four markups and `MarkupsReadTool` shows no hardcoded `80` / device friendly ID.
- [x] 4.2 Update hosted `polling_url` to the `{{ station_id }}` template and add the `station_id` and `author_bio` custom fields via TRMNL MCP; verify `IntegrationsShowTool` and `MergeVariablesShowTool`/refresh show the default station resolves and the fields are exposed, falling back to the TRMNL UI only if MCP rejects `custom_fields`.
- [x] 4.3 Capture `MarkupsScreenshotTool` previews for `markup_full`, `markup_half_horizontal`, `markup_half_vertical`, and `markup_quadrant` on `og_plus` and `v2`; verify each shows populated public station data without the author's device ID.

## Workflow follow-up

- Set the hosted plugin description to `Current levels for German rivers` in TRMNL plugin settings UI (not writable through the plugin MCP key).
- In the TRMNL publish window, run **Ask trmy**, fix any findings, and submit for public recipe review (or publish unlisted).
- Keep the Recipe Master in a demo state and install the published recipe separately for personal device use.
