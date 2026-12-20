# Design

## Context

See `proposal.md` for motivation. The current plugin has one `markup_full` view, a placeholder `shared.liquid`, and hardcoded values in several places:

- `src/settings.yml` polls `.../stations/rhein-mannheim/summary` directly and has no `custom_fields` or `recipe_overview`.
- `src/full.liquid` contains a static `80` / `from sealevel` item and uses `trmnlp.device.friendly_id` in the title bar.
- `.trmnlp.yml` ignores `author_contact_method` because the plugin has no `author_bio`.
- `src/half_horizontal.liquid`, `src/half_vertical.liquid`, and `src/quadrant.liquid` do not exist.
- `tests/plugin_spec.rb` has targeted behavior tests but not `it_behaves_like 'a publishable recipe'`.

TRMNL's recipe review guidance requires a short description, a 100+ word `author_bio` with a contact link, a preview-safe screen, and passing trmnlp publishable-recipe tests across views, screens, orientations, dark mode, options, and API failures.

## Goals / Non-Goals

**Goals:**
- Make the plugin work for any station slug via a custom field while keeping Mannheim as the default.
- Remove hardcoded placeholder data and personal device IDs from public screens.
- Add recipe metadata and multi-view markup that pass the publishable recipe test suite.
- Sync markups and settings to the hosted TRMNL plugin via MCP and leave the final UI publication review ready.

**Non-Goals:**
- Building a curated station dropdown or live station search UI; a documented `station_id` slug field is enough.
- Adding charts to the compact half/quadrant views.
- Changing the public Wasserspiegel API, polling strategy, or Taskfile.
- Submitting the publication or clicking **Ask trmy** automatically; those are manual UI/review actions.

## Decisions

- **Use a required string `station_id` field with default `rhein-mannheim`.** The API station catalog can grow, so a free-form slug with a helpful description/link avoids maintaining a static select list. Polling URL becomes `https://api.wasserspiegel.info/api/v1/stations/{{ station_id }}/summary?period=P10D`; the field is non-optional with a default so installs work immediately and blank values are not sent.
- **Remove the hardcoded `80` / `from sealevel` item and use the extra space for the station header.** Change the station item to fill the row (`col--span-3` alongside the `km` item) rather than inventing an elevation API field that does not exist.
- **Show station context in the title-bar instance instead of the author's device ID.** Use `{{ station.water }}` (for example `RHEIN`) so compact/mashup views identify the river without exposing `trmnlp.device.friendly_id`.
- **Keep `full` as the rich view and make compact views chart-free.** `full` keeps the adaptive `TRMNLCharts` chart. `half_horizontal`, `half_vertical`, and `quadrant` show station name/water and the essential level/trend values using framework classes; avoiding duplicate Highcharts instances keeps the smaller views readable and avoids chart-id/overflow issues.
- **Add recipe metadata in `src/settings.yml` and remove the lint ignore.** Add `author_bio` with 100+ words, credits, and the public repository link `https://github.com/wasserspiegelinfo/wasserspiegel` as contact; add a 100+ word `recipe_overview`; keep the 32-character description `Current levels for German rivers`. Remove `ignored_lint_rules: author_contact_method` from `.trmnlp.yml`.
- **Use TRMNL's `a publishable recipe` shared example as the acceptance gate.** Give it `mocks` for the summary endpoint and default `custom_fields` (`station_id: rhein-mannheim`), keep the existing targeted tests, and add a custom-station URL test. If empty/error responses reveal Liquid/chart problems, guard the affected markup rather than weakening the shared example.
- **Sync hosted plugin content via MCP but publish manually.** `MarkupsWriteTool` and `IntegrationsWriteSettingsTool` can update the markups, `polling_url`, and `custom_fields`; the hosted `description` field is not writable through the plugin MCP key, so the final description/publish/Ask trmy steps stay manual in TRMNL.

## Risks / Trade-offs

- [Invalid station slug leads to an empty/404 API response] → Keep the field required with a valid default and document how to find station slugs in the field help text; publishable API-failure tests ensure failures render cleanly.
- [Compact views overflow or clip on small/mashup sizes] → Run the full publishable-recipe matrix on all views/screens and adjust layouts until `have_no_overflow` and text checks pass.
- [Publishable recipe shared example adds many browser renders and test time] → Keep the mock fixture small (three observations) and share default fields via `let`; expect a longer but bounded test run.
- [Hosted `custom_fields` update rejected by MCP] → Verify through `IntegrationsShowTool`; if the field cannot be written with the plugin key, mirror the YAML settings in the TRMNL UI before publishing.
- [Recipe master preview shows personal data] → Remove device friendly ID and rely only on public API/station data; keep the master in a demo state and install a separate copy for personal use.

## Migration Plan

1. Update local settings, metadata, `.trmnlp.yml`, full/compact markups, and tests.
2. Run `task lint`, `task test`, and `task build`; make the full publishable-recipe suite pass.
3. Write the updated markups, `polling_url`, and `custom_fields` to the hosted plugin via TRMNL MCP and verify previews on supported devices.
4. Manual follow-up: set the hosted description and verify About This Plugin in TRMNL UI, run **Ask trmy**, fix findings, then submit for public review (or publish unlisted).
5. Rollback: revert repo changes; restore previous hosted markup versions/settings via TRMNL version history or previous settings snapshot.
