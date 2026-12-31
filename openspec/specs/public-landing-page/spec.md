# public-landing-page Specification

## Purpose

Defines the public landing page at wasserspiegel.info: bilingual entry points, a live preview of the TRMNL recipe, honest links to the TRMNL recipe and apps, and delivery through Cloudflare Pages and a Worker.

## Requirements

### Requirement: Bilingual entry routes

The landing page SHALL provide a German page at `/` and an English page at `/en/`. Each page SHALL declare its language, a unique title and description, a canonical URL, and alternate-language links, and SHALL include a visible link to the other language page.

#### Scenario: German page is the default

- **WHEN** a visitor requests `/`
- **THEN** the response is a German page with `lang="de"`, German copy, canonical URL `https://wasserspiegel.info/`, and an alternate link to `https://wasserspiegel.info/en/`

#### Scenario: English page is available

- **WHEN** a visitor requests `/en/`
- **THEN** the response is an English page with `lang="en"`, English copy, canonical URL `https://wasserspiegel.info/en/`, and a link back to `https://wasserspiegel.info/`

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

### Requirement: Store links use honest states

The page SHALL link to the TRMNL recipe, the Sailfish OS app store, and the Android app store from one shared link configuration. Configured HTTP or HTTPS URLs SHALL render as external links. Missing or placeholder URLs SHALL render as visible "coming soon" text and SHALL NOT render as dead or misleading links.

#### Scenario: Links are configured

- **WHEN** a store URL is configured
- **THEN** the corresponding page item is an anchor to that URL with descriptive link text and safe external-link attributes

#### Scenario: Links are not configured yet

- **WHEN** a store URL is missing or still a placeholder
- **THEN** the corresponding item shows a visible coming-soon label and is not rendered as a clickable link

### Requirement: Accessible and responsive page

The landing page SHALL use semantic landmarks, one main heading per page, descriptive link text, visible keyboard focus, WCAG AA text contrast, reduced-motion support, and a layout without horizontal overflow from 320px to desktop widths. Charts SHALL provide a non-visual alternative for their data.

#### Scenario: Mobile layout

- **WHEN** a page is viewed at a 320px viewport
- **THEN** content fits without horizontal scrolling and interactive targets remain usable

#### Scenario: Keyboard navigation

- **WHEN** a visitor navigates the page with Tab, Enter, and Escape where applicable
- **THEN** every interactive element is reachable in a logical order with a visible focus indicator

#### Scenario: Chart alternative

- **WHEN** the 10-day chart is rendered
- **THEN** the chart has an accessible label and a text or tabular alternative exposing the plotted readings

### Requirement: Authentic, evidence-based content

The page SHALL present only verifiable product facts and real preview data. It SHALL NOT use fabricated statistics, testimonials, trust claims, dead navigation, or decorative filler sections. Each section SHALL serve the product story: what Wasserspiegel shows, the live TRMNL preview, and where to get it.

#### Scenario: Content review

- **WHEN** the page copy and sections are reviewed
- **THEN** every claim and number is sourced from the project or the live API, and every navigation or call-to-action link has a real destination or an explicit coming-soon state

### Requirement: Local build and run tasks

The project SHALL provide Taskfile commands to build the static landing page into `_build/site/` and to run the page locally with its preview endpoint. Building the landing page SHALL NOT remove or overwrite the existing TRMNL plugin files in `_build/`.

#### Scenario: Static landing page build

- **WHEN** `task site:build` runs
- **THEN** `_build/site/` contains the German and English pages, styles, scripts, and link configuration, and existing files such as `_build/full.html` remain unchanged

#### Scenario: Local webpage run

- **WHEN** `task site:dev` runs
- **THEN** the page is served locally at a documented URL, both `/` and `/en/` load, and `/api/preview` is handled by the local Worker started with `cf dev` so the live preview can be tested

### Requirement: Cloudflare CLI and delivery

The static site SHALL deploy to Cloudflare Pages at `wasserspiegel.info` from the committed `site/` directory through Cloudflare Pages Git integration, triggered or managed with `cf`. The preview API SHALL deploy as a Cloudflare Worker route at `/api/preview` using `cf` and a `cloudflare.config.ts` configuration. The static pages and their assets SHALL be served without requiring the existing TRMNL plugin build.

#### Scenario: Pages output serves both languages

- **WHEN** the GitHub-connected Pages project publishes the `site/` directory
- **THEN** `/`, `/en/`, styles, and browser scripts are served with no build step

#### Scenario: Worker handles the preview route

- **WHEN** a same-origin request reaches `/api/preview` on the deployed domain
- **THEN** the Worker handles it and the remaining paths continue to be served by Pages

#### Scenario: Cloudflare CLI is used

- **WHEN** Worker development, build, or deployment commands are run
- **THEN** they invoke `cf` and read `worker/cloudflare.config.ts`, with no `wrangler.jsonc`, `wrangler.toml`, or `npx wrangler` steps
