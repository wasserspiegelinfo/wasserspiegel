# Spec Delta

## Purpose

Defines the Framework version contract and the rendering behavior of the Wasserspiegel TRMNL plugin across Framework v3.4 devices, dark mode, themes, and adaptive charts.

## ADDED Requirements

### Requirement: Framework version is pinned to 3.4.7

The plugin project and the hosted TRMNL plugin SHALL both identify TRMNL Framework `3.4.7` as the framework version used to render the Wasserspiegel screen.

#### Scenario: Local and hosted framework version

- **WHEN** the plugin settings are inspected in the repository or through the TRMNL plugin configuration
- **THEN** both report framework version `3.4.7`

### Requirement: Screen renders with the v3.4 framework styles

The station screen SHALL continue to show the station name, water body, kilometer, current level, trends, and observation chart on TRMNL OG and TRMNL X using documented Framework v3.4 utilities without deprecated numbered borders or legacy shade classes.

#### Scenario: Existing station screen on supported devices

- **WHEN** the full view renders on `og_plus` and `v2` with the station summary response
- **THEN** all station values, trend labels, and the observation chart remain visible without overflow or leaked values

#### Scenario: Deprecated markup avoided

- **WHEN** the plugin markup is checked against Framework 3.4 lint rules and documentation
- **THEN** it uses v3 shade-step borders and documented color utilities instead of deprecated numbered border levels or legacy shade classes

### Requirement: Screen remains legible under themes and dark mode

The screen SHALL render legibly under each built-in Framework theme and under dark mode because its text, surfaces, borders, icon, and chart derive their paint from the framework rather than fixed black values.

#### Scenario: Built-in theme rendering

- **WHEN** the full view renders with the `black-and-yellow`, `dark`, or `white-and-red` theme
- **THEN** the screen shows all station values and the chart without page errors, overflow, or leaked text

#### Scenario: Dark mode rendering

- **WHEN** the full view renders with dark mode enabled
- **THEN** the text, title-bar icon, divider, and chart remain visible and the screen has no page errors or overflow

### Requirement: Chart adapts to device and theme

The observation chart SHALL derive its series, grid, axis, and label paint from the live TRMNL framework so it adapts when the device, scale, dark mode, or theme changes while preserving one plotted point per observation.

#### Scenario: Chart on grayscale and color devices

- **WHEN** the full view renders on grayscale and color device models with observations
- **THEN** the chart draws one point per observation with legible axes and labels and no page errors or overflow

#### Scenario: Chart follows theme changes

- **WHEN** the active theme or dark mode changes after the screen has rendered
- **THEN** the chart rebuilds using the new framework paint and remains legible and populated

### Requirement: Automated tests cover the Framework 3.4 upgrade

The `trmnlp` test suite SHALL validate the upgraded framework rendering across supported devices, themes, and dark mode using mocked station data.

#### Scenario: Test suite passes

- **WHEN** the plugin test suite is run
- **THEN** it renders the station screen on `og_plus` and `v2`, a built-in theme, and dark mode and passes all assertions for values, chart points, overflow, and page problems
