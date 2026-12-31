# Spec Delta

## ADDED Requirements

### Requirement: Header link to the map page

Each landing page SHALL include a visible link in its site header to the map page in the same language, alongside the existing language switch.

#### Scenario: German landing page links to German map

- **WHEN** a visitor views `/`
- **THEN** the site header contains a link labelled in German to `/karte/`

#### Scenario: English landing page links to English map

- **WHEN** a visitor views `/en/`
- **THEN** the site header contains a link labelled in English to `/en/map/`
