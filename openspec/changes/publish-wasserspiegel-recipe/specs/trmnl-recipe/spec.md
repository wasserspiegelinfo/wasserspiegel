# Spec Delta

## Purpose

Defines the behavior and metadata needed for the Wasserspiegel TRMNL plugin to be published and maintained as a public recipe usable by other TRMNL users.

## ADDED Requirements

### Requirement: Station selection is configurable

The plugin SHALL expose a `station_id` custom field defaulting to `rhein-mannheim` and SHALL use that value in the summary polling URL instead of a hardcoded station path.

#### Scenario: Default station

- **WHEN** the plugin polls with the default custom field values
- **THEN** it requests `https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D`

#### Scenario: Custom station

- **WHEN** an installer sets `station_id` to another valid station slug
- **THEN** the plugin polls the summary endpoint for that station slug and renders the returned station data

### Requirement: Public screen avoids hardcoded personal or placeholder data

The rendered screen SHALL NOT show a hardcoded elevation value or the author's device friendly ID.

#### Scenario: Clean public screen

- **WHEN** any recipe view renders with station data
- **THEN** the screen contains only values from the API response and framework/plugin metadata, with no hardcoded `from sealevel` value and no device friendly ID

### Requirement: Recipe metadata meets TRMNL publishing guidance

The plugin SHALL provide a short description of at most 35 characters, a 100+ word `author_bio` with a reachable project contact link, and a 100+ word `recipe_overview`; lint SHALL pass without ignoring the author-contact rule.

#### Scenario: Metadata validation

- **WHEN** the plugin is linted and its recipe metadata is inspected
- **THEN** the description is `Current levels for German rivers`, the author bio and overview meet their word minimums, and the author bio contains a GitHub or website contact link

### Requirement: All TRMNL recipe views render station data

The plugin SHALL provide markups for `full`, `half_horizontal`, `half_vertical`, and `quadrant` views that each render populated station data without page errors, overflow, leaked values, or overlapping/cut text.

#### Scenario: Every view on every supported recipe screen

- **WHEN** each view renders on TRMNL OG and TRMNL X in landscape and portrait, including dark mode
- **THEN** it draws populated station content without page errors, overflow, leaked values, or text problems

### Requirement: Recipe views survive API failures

All recipe views SHALL render cleanly when the station API returns an empty response, returns HTTP 500, or cannot be reached.

#### Scenario: API failure renders

- **WHEN** the full view renders while the polling request returns nothing, returns 500, or fails to connect
- **THEN** the screen has no page problems, no leaked values, and no transform error

### Requirement: Publishable recipe tests cover the plugin

The test suite SHALL include TRMNL's `a publishable recipe` shared examples with mocked station responses and custom field defaults, and all tests SHALL pass.

#### Scenario: Recipe test suite passes

- **WHEN** `task test` runs the plugin test suite
- **THEN** the publishable-recipe checks for all views, screens, dark mode, API failures, and field options pass alongside the existing behavior tests
