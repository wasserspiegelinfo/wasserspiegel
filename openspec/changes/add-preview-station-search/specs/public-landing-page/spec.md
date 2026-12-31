# Spec Delta

## MODIFIED Requirements

### Requirement: Live TRMNL plugin preview
The landing page SHALL show a live preview of the Wasserspiegel TRMNL plugin using current data. It SHALL default to the `rhein-mannheim` station and SHALL let visitors search and select another active collectable station. The preview SHALL display the selected station's name, river, kilometre when available, current level in centimetres, 1-day and 3-day changes, and a 10-day chart derived from the returned observation values.

#### Scenario: Live data is available
- **WHEN** the default preview request succeeds with station data for `rhein-mannheim`
- **THEN** the page renders that station's identity, current level, 1-day and 3-day values, and a 10-day chart from that response, with the observation timestamp shown

#### Scenario: Visitor selects another station
- **WHEN** the visitor searches for another station and selects a result
- **THEN** the preview loads and renders that station's identity, current level, trends, and chart, and no hardcoded Mannheim heading remains when a different station is shown

#### Scenario: Station without river kilometre
- **WHEN** the selected station summary has `location.km: null` and valid readings
- **THEN** the preview renders the station identity, level, trends, and chart without a kilometre label instead of failing or showing a fabricated value

#### Scenario: No observations are available
- **WHEN** the preview response contains station data but no current observation or observations
- **THEN** the preview shows an explanatory empty state instead of fabricating or reusing stale values

### Requirement: Preview loading and error states
The preview SHALL show a loading state while its request for the currently selected station is pending and an explicit error state when the request fails. The error state SHALL name that live data could not be loaded and SHALL offer a retry action that repeats the request for the currently selected station.

#### Scenario: Preview is loading
- **WHEN** the default preview or a newly selected station preview request is pending
- **THEN** the preview area shows a loading message and no placeholder or stale readings

#### Scenario: Preview fails and the visitor retries
- **WHEN** the preview request fails or returns an error response for the default or selected station
- **THEN** the preview area shows an error message and a retry button, and activating the button repeats the request for that station

### Requirement: Preview endpoint
The system SHALL expose `GET /api/preview` that fetches the summary for default `rhein-mannheim` or one validated `station` slug from `api.wasserspiegel.info`, validates the response, and returns only preview fields as JSON. It SHALL reject non-GET methods, accept only one lowercase slug of at most 64 characters (never a URL/path), cache successful responses per station, return 404 for unknown stations, bound upstream reads including the body, and allow nullable `km`.

#### Scenario: Preview data is fetched and reduced
- **WHEN** the endpoint receives a `GET` request and the upstream succeeds with valid station data
- **THEN** it returns JSON containing the station identity, latest observation, trends, and observations needed by the page, without unrelated upstream fields, fetching the fixed `rhein-mannheim` summary when no `station` parameter is supplied

#### Scenario: Selected station preview data is fetched and reduced
- **WHEN** the endpoint receives `GET /api/preview?station=rhein-koln` and the upstream succeeds
- **THEN** it fetches the summary for `rhein-koln` from the fixed API host and path and returns the same reduced shape for that station

#### Scenario: Station without river kilometre is accepted
- **WHEN** the upstream summary for the selected station has `location.km: null` and valid readings
- **THEN** the endpoint returns `200` JSON with `station.km: null` instead of treating it as an upstream failure

#### Scenario: Invalid station parameter is rejected
- **WHEN** the endpoint receives an empty, repeated, overlong (over 64 characters), or non-slug `station` value, such as a path segment, URL, slash, whitespace, or encoded traversal
- **THEN** it responds with a `400` JSON error without a cache lookup or upstream call

#### Scenario: Unknown station
- **WHEN** the upstream returns `404` for the requested station slug
- **THEN** the endpoint returns a `404` JSON error without caching it

#### Scenario: Responses are cached per station
- **WHEN** successful responses for different stations are requested within the cache lifetime
- **THEN** each station is cached under a key built from its validated slug and never returns another station's cached payload

#### Scenario: Upstream fails
- **WHEN** the upstream returns a non-404 error, times out before or while streaming its response body, or returns malformed data
- **THEN** the endpoint returns a JSON error with a `502` status instead of partial or fabricated readings

#### Scenario: Unsupported method
- **WHEN** the endpoint receives a method other than `GET`
- **THEN** it responds with `405`

## ADDED Requirements

### Requirement: Preview station search
The landing page SHALL provide an accessible, localized station search control that queries the public station list API for active collectable stations and selects one for the preview. Search SHALL require at least two non-blank characters, SHALL show station name, river, and river kilometre when available in results, SHALL close results after selection, and SHALL show localized loading, no-results, and search-error states without disrupting the current preview.

#### Scenario: Search returns matching stations and selects one
- **WHEN** a visitor enters a query such as `köln`
- **THEN** the page requests the public station list API with `collectable=true`, the trimmed query, and a bounded result limit, displays matching stations with name, river, and kilometre, and selecting one loads its preview

#### Scenario: Results without river kilometre remain selectable
- **WHEN** a search result station has a null or missing river kilometre
- **THEN** it appears with station name and river without a kilometre label and can be selected to load its preview

#### Scenario: Short or blank query does not search
- **WHEN** the visitor has typed fewer than two non-blank characters
- **THEN** no station search request is made and no stale results are shown

#### Scenario: No matches
- **WHEN** the station search succeeds with no matching stations
- **THEN** the control shows a localized no-results message and keeps the current preview unchanged

#### Scenario: Search fails
- **WHEN** the station search request fails or returns an invalid payload
- **THEN** the control shows a localized search error and keeps the current preview available

#### Scenario: Keyboard and accessible interaction
- **WHEN** a keyboard or screen-reader user operates the search combobox
- **THEN** focus stays on the input, active options are exposed through `aria-activedescendant`, states are announced through a live region, arrow keys, Enter, and Escape work, results close on selection, Escape, outside interaction, or focus leaving, pending searches are cancelled on dismissal so late results cannot reopen the list, and long labels remain visible and usable at a 320px touch viewport

#### Scenario: Stale search responses are ignored
- **WHEN** the query changes, a station is selected, or the control is dismissed while an earlier search or preview request is still pending
- **THEN** only the latest applied query/selection changes the UI and stale results or previews do not overwrite it
