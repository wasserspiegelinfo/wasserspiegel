# Spec Delta

## Purpose

Defines how the Wasserspiegel TRMNL plugin fetches station data from the Wasserspiegel API, renders the ePaper station screen, and supports local development and automated testing with trmnlp.

## ADDED Requirements

### Requirement: Plugin polls the Wasserspiegel API summary endpoint

The TRMNL plugin SHALL fetch its polling data from the Wasserspiegel API station summary endpoint for `rhein-mannheim`, covering a ten-day period, over HTTPS without authentication.

#### Scenario: Polling the migrated endpoint

- **WHEN** TRMNL refreshes the Wasserspiegel plugin
- **THEN** it requests `https://api.wasserspiegel.info/api/v1/stations/rhein-mannheim/summary?period=P10D` and uses the returned JSON as merge variables

### Requirement: Screen renders station identity and location from the new response

The screen SHALL display the station name, water body, and river kilometer from the new API station object.

#### Scenario: Station header values

- **WHEN** the API returns a station with `name`, `water`, and `location.km`
- **THEN** the screen shows the station name as the primary heading, the water body as its label, and the river kilometer in the "KM from source" item

### Requirement: Screen renders current level and trends from the new response

The screen SHALL display the latest water level and the one-day and three-day change values from the new API `water_level` object.

#### Scenario: Water-level values

- **WHEN** the API returns `water_level.latest.value`, `water_level.trend.p1d.value`, and `water_level.trend.p3d.value`
- **THEN** the screen shows those values as the current level, 1-day change, and 3-day change respectively

#### Scenario: Missing trend data

- **WHEN** the API omits `water_level.trend.p1d` or `water_level.trend.p3d`
- **THEN** the screen still renders without error and leaves the corresponding change value empty

### Requirement: Chart plots observations from the new response

The screen SHALL plot the series from `water_level.observations` on the "last 10 days" chart, using each observation's timestamp and value.

#### Scenario: Observation history

- **WHEN** the API returns a non-empty `water_level.observations` array
- **THEN** the chart contains one timestamp/value point for each observation in the array

### Requirement: Local development uses the trmnlp plugin project

The repository SHALL be a trmnlp plugin project whose settings point at the Wasserspiegel API summary endpoint and whose full markup renders the station screen, so local preview uses the same plugin source as TRMNL.

#### Scenario: Local preview renders live API data

- **WHEN** the user starts the local preview with trmnlp
- **THEN** it polls the new summary endpoint and renders the station name, water body, kilometer, level, trends, and chart observations in the full view

### Requirement: Automated tests validate the new API mapping

The trmnlp test suite SHALL render the full view with mocked new-API summaries without requiring the live API.

#### Scenario: Rendered screen values on TRMNL devices

- **WHEN** the tests render the full view for `og_plus` and `v2` with a mocked summary
- **THEN** the screen shows the mocked station name, water body, kilometer, latest level, trends, and chart observations without overflow or page errors

#### Scenario: Missing trends in the mocked response

- **WHEN** the mocked summary omits the `p1d` and `p3d` trends
- **THEN** the screen still renders the current level with no leaked values or page errors
