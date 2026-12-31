# Spec Delta

## Purpose

Defines the public bilingual river map at wasserspiegel.info: routes, bundled Germany geometry, live station markers and selection, loading and failure states, an accessible station list, localization, and the API CORS contract the page depends on.

## ADDED Requirements

### Requirement: Bilingual map routes

The site SHALL serve a German map page at `/karte/` and an English map page at `/en/map/`. Each page SHALL declare its language, a unique title and description, a canonical URL, self-referencing and alternate-language hreflang links including a German `x-default`, a visible language switch to the other map page, and a visible link back to its landing page.

#### Scenario: German map page

- **WHEN** a visitor requests `/karte/`
- **THEN** the response is a German page with `lang="de"`, canonical URL `https://wasserspiegel.info/karte/`, hreflang links for German `/karte/`, English `/en/map/`, and `x-default` `/karte/`, a language switch to `/en/map/`, and a link to `/`

#### Scenario: English map page

- **WHEN** a visitor requests `/en/map/`
- **THEN** the response is an English page with `lang="en"`, canonical URL `https://wasserspiegel.info/en/map/`, hreflang links for German `/karte/`, English `/en/map/`, and `x-default` `/karte/`, a language switch to `/karte/`, and a link to `/en/`

### Requirement: Localized map interface

All visible and accessible map interface text SHALL use the language of the route: loading, error, retry, empty, legend, controls, station card labels, unavailable labels, station list headings, and attribution labels. German serves on `/karte/` and English on `/en/map/`.

#### Scenario: German map interface

- **WHEN** the German map page is viewed in loading, loaded, empty, and error states
- **THEN** every visible and accessible interface string is German and contains no English fallback text

#### Scenario: English map interface

- **WHEN** the English map page is viewed in loading, loaded, empty, and error states
- **THEN** every visible and accessible interface string is English and contains no German fallback text

### Requirement: Bundled Germany geometry

The map page SHALL render Germany's outline, major rivers, and major cities from geometry bundled with the static site, with attribution for the retained sources shown: Natural Earth (outline and populated places) and OpenStreetMap contributors, ODbL (rivers). Rendering the basemap SHALL NOT require an external map tile service.

#### Scenario: Basemap renders without tile requests

- **WHEN** the map page loads
- **THEN** the country outline, rivers, and cities render from a same-origin data file, and the page makes no requests to external map tile hosts

#### Scenario: Attribution is visible and accurate

- **WHEN** the map page is viewed
- **THEN** the displayed attribution names Natural Earth and OpenStreetMap contributors for the geometry actually rendered, and does not claim PEGELONLINE attribution for the omitted station snapshot

### Requirement: Live station markers

The map page SHALL fetch the map overview directly from `https://api.wasserspiegel.info/api/v1/map/overview?period=P90D` and show one marker for each returned station with a non-empty id, a non-empty name, and finite latitude and longitude. Markers SHALL be distinguished by `trend_status` (`rising`, `falling`, `stable`, `unknown`) through shape and color.

#### Scenario: Stations are plotted

- **WHEN** the overview request succeeds with stations that have valid identity and coordinates
- **THEN** the map shows a marker for each such station using the state from `trend_status`, and stations without identity or coordinates are omitted from the map and station list

### Requirement: Marker legend

The map page SHALL show a legend for the four marker states with distinct shapes and labels. The legend SHALL describe a stable trend as a 1-day change within ±5 cm, matching the API definition, and SHALL NOT call it a 24-hour change.

#### Scenario: Legend explains marker states accurately

- **WHEN** the map is shown
- **THEN** a legend labels rising, falling, stable, and no-data/unknown markers with distinct shapes and describes stable as a 1-day change within ±5 cm, never as a 24-hour band

### Requirement: Map pan, zoom, and selection

The map SHALL support bounded panning and zooming with the viewport clamped to the Germany bounds, keyboard-operable zoom controls, and a reset that restores the full Germany extent. Selecting a marker SHALL highlight it and open a station card; selecting the map background or closing the card SHALL clear the selection. On touch screens, vertical page scrolling SHALL remain possible outside horizontal map drags.

#### Scenario: Marker is selected

- **WHEN** a visitor selects a station marker
- **THEN** the marker is highlighted and the station card shows that station's name, river, level, 1-day change, trend status, level/reference status, and 90-day range status from the overview response

#### Scenario: Station lacks current data

- **WHEN** the selected station has no latest reading, 1-day change, or classification value
- **THEN** the card shows an explicit localized unavailable label instead of a fabricated value

#### Scenario: Pan, zoom, and reset

- **WHEN** the visitor drags the map, uses zoom controls, or activates reset
- **THEN** the viewport changes within bounds, markers keep a constant on-screen size, and reset restores the full Germany extent

#### Scenario: Selection is cleared

- **WHEN** the visitor activates the card close control or clicks the map background
- **THEN** the highlight and station card clear

#### Scenario: Touch scrolling on a narrow screen

- **WHEN** a visitor swipes vertically over the map at a 320px viewport
- **THEN** the page can scroll to the content below the map rather than trapping all touch gestures in map panning

### Requirement: Map loading, error, and empty states

The map page SHALL show a loading state while resources are pending. It SHALL show a localized error state naming that map data could not be loaded with a retry action when the geometry file or overview request fails, returns an invalid response, or contains malformed top-level data. It SHALL show an empty state when a successful overview has no stations with coordinates.

#### Scenario: Request is loading

- **WHEN** the map page has started loading geometry and the overview request and has not received both responses
- **THEN** the map area shows a localized loading message

#### Scenario: Overview request fails and visitor retries

- **WHEN** the overview request fails, returns an error response, or returns an invalid payload
- **THEN** the page shows an error message and a retry button, and activating the button repeats the failed request

#### Scenario: Geometry fails and visitor retries

- **WHEN** the geometry file request fails or contains invalid geometry data
- **THEN** the page shows the same localized error state with retry, and retrying reloads the geometry and any failed data request

#### Scenario: No stations with coordinates

- **WHEN** the overview request succeeds but no station has usable identity and coordinates
- **THEN** the page shows an explanatory localized empty state instead of an empty map with no message

### Requirement: Accessible station list

The map page SHALL provide a collapsed, collapsible station list as an accessible non-map alternative to markers. The list SHALL contain exactly the validated plotted stations sorted by river then name, showing station name, river, and level; activating an entry by keyboard or pointer SHALL select the corresponding marker and open the same station card.

#### Scenario: Keyboard user selects a station

- **WHEN** a keyboard user expands the station list and activates an entry
- **THEN** the corresponding marker is selected and the station card shows that station

#### Scenario: Mobile and reduced-motion layout

- **WHEN** the map page is viewed at a 320px viewport or with reduced motion enabled
- **THEN** content fits without horizontal scrolling, controls remain usable, and motion is reduced

### Requirement: Public API CORS allowlist

The public API SHALL send CORS headers on the public stations and map GET data routers only when the request `Origin` matches a configured allowlist that includes `https://wasserspiegel.info` and local development origins. CORS SHALL also cover rate-limit and error responses on those routes, handle preflight with a successful 2xx, and never apply to admin routes.

#### Scenario: Allowed origin

- **WHEN** an allowlisted origin sends GET to a public stations or map data route
- **THEN** the response includes `Access-Control-Allow-Origin` for that origin and `Vary: Origin`, including when the response is an error or rate-limit response

#### Scenario: Preflight

- **WHEN** an allowlisted origin sends an OPTIONS preflight to a public data route
- **THEN** the API returns a successful 2xx response advertising `GET`, `HEAD`, and `OPTIONS`

#### Scenario: Disallowed origin

- **WHEN** a request comes from an origin outside the allowlist, including a malformed or wildcard origin entry in configuration
- **THEN** the response does not include `Access-Control-Allow-Origin`

#### Scenario: Admin route is excluded

- **WHEN** a cross-origin request targets an admin route from an allowlisted origin
- **THEN** the response does not include CORS headers

### Requirement: Landing and build integration

Both landing pages SHALL include a visible header link to their map page, and the static site build SHALL stage the map pages and their assets alongside the existing landing pages.

#### Scenario: Landing header links to map

- **WHEN** a visitor views `/` or `/en/`
- **THEN** the header contains a link to `/karte/` or `/en/map/` respectively

#### Scenario: Static build includes map pages

- **WHEN** `task site:build` runs
- **THEN** `_build/site/karte/index.html`, `_build/site/en/map/index.html`, and the map assets exist while existing TRMNL plugin build files remain unchanged
