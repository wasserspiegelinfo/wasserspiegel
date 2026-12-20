# Proposal

## Why

The Wasserspiegel plugin is still shaped like a private Mannheim-only plugin: the polling URL is hardcoded, the screen includes a hardcoded "80 from sealevel" value, only the full view has markup, and the recipe metadata and publishable-recipe checks are incomplete. To publish it as a public TRMNL recipe and pass TRMNL's **Ask trmy** review, it must be configurable for other stations, safe for public previews, usable in all TRMNL views, and covered by the publishable recipe test suite.

## What Changes

- Make the station configurable:
  - add a `station_id` custom field defaulting to `rhein-mannheim`;
  - interpolate it into the polling URL for the station summary endpoint;
  - add a test showing a non-default station ID changes the polling URL.
- Remove misleading hardcoded data:
  - remove the static `80` / `from sealevel` item from the full view;
  - replace the title-bar device friendly ID with station context so the recipe preview does not expose the author's device ID.
- Add recipe metadata:
  - add an `author_bio` custom field with a 100+ word description, credits, and the project GitHub link as contact;
  - add a 100+ word `recipe_overview`;
  - keep the short description `Current levels for German rivers`;
  - remove the `author_contact_method` lint ignore from `.trmnlp.yml` so lint validates the real metadata.
- Add compact markups for `half_horizontal`, `half_vertical`, and `quadrant` alongside the full view, and make all views render safely when the API returns empty data or errors.
- Add `it_behaves_like 'a publishable recipe'` to `tests/plugin_spec.rb` and verify the recipe suite covers every view, supported screen/orientation, dark mode, API failures, and custom-field options.
- Sync the updated markups and settings to the hosted TRMNL plugin via MCP, verify previews, then leave the final publication actions (description field in UI, **Ask trmy**, submit review) as manual follow-up.

## Capabilities

### New Capabilities

- `trmnl-recipe`: Public recipe readiness for the Wasserspiegel plugin, including station configurability, recipe metadata, multi-view markup, and publishable-recipe test coverage.

### Modified Capabilities

None.

## Impact

- `src/settings.yml`
- `src/full.liquid`, new `src/half_horizontal.liquid`, `src/half_vertical.liquid`, `src/quadrant.liquid`
- `src/shared.liquid`
- `tests/plugin_spec.rb`
- `.trmnlp.yml`
- Hosted TRMNL plugin markups and settings; publication remains a manual TRMNL UI/review step.
- No API, Taskfile, or backend changes.
