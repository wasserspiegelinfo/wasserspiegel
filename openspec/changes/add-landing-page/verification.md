# Verification Notes

## Task 2.3: static page checks

Checked with Playwright against a local static server at widths 320px, 768px, and 1440px.

- Horizontal overflow: none at any checked width.
- Touch targets: all interactive elements are at least 44px in both dimensions after adding `min-width: 44px` to footer links.
- Keyboard focus: Tab reaches the brand link first with a visible 2.4px solid focus outline.
- Language switch: clicking `English` navigates from `/` to `/en/`, updates `lang` to `en`, updates the title, and updates the canonical URL to `https://wasserspiegel.info/en/`.
- Reduced motion: with `prefers-reduced-motion: reduce`, link transition duration resolves to `1e-05s`.
- Contrast checks against paper `#f3efe3` and panel `#fbf8ef`: ink 14.53/15.73, muted 7.24/7.84, river dark 9.15/9.91, river 6.57, rust 5.23/5.66. All text pairs pass WCAG AA.

## Tasks 3.1 and 3.2: preview states and chart

Checked in Playwright with a mocked `/api/preview` response on the static server.

- Loading: shows `Aktuelle Werte werden geladen ...`, state `loading`, gauge hidden, no placeholder readings.
- Populated: station `MANNHEIM`, river `RHEIN`, level `211 cm`, trends `-10,8 cm` and `-28,9 cm`, timestamp exposed via `time[datetime]`, gauge visible with max `220` and min `211`, no horizontal overflow.
- Chart: inline SVG path rendered from three observations, caption `10-Tage-Verlauf: RHEIN, MANNHEIM, in Zentimetern.`, summary `3 Messwerte zwischen 211 und 220 cm, zuletzt 211 cm.`, and a details table with 3 rows matching the observation count.
- Empty: shows the station header and the explanatory empty message, no fabricated values.
- Error and retry: a 502 response shows the error message and an `Erneut versuchen` button; clicking retry after switching the mock back to success renders the populated preview.
- Console: the only console error was the intentional mocked 502 during the error test.

## Task 3.3: live browser pass

Checked the built site through the local Worker (`task worker:dev`), a local static proxy, and the public API.

- Live data loaded for `MANNHEIM` / `RHEIN`: level `213 cm`, trends `-8,8 cm` and `-26,9 cm`, timestamp `2026-12-20T17:00:00Z` displayed as `Gemessen: 20.12.2026, 18:00`.
- Chart rendered as inline SVG, caption `10-Tage-Verlauf: RHEIN, MANNHEIM, in Zentimetern.`, gauge showed the observed range `334` to `162`, and the table alternative had 959 rows for the returned observations.
- With the Worker stopped and the page reloaded, the preview showed the error state `Live-Daten konnten nicht geladen werden.` with the `Erneut versuchen` button and the gauge hidden.
- After restarting the Worker, activating `Erneut versuchen` reloaded the live preview with real data.
- The browser request to `/api/preview` uses `cache: "no-store"` so local retries and reloads reach the Worker instead of being masked by browser HTTP caching.

## Task 4.1: local build and dev tasks

- `task site:build` created `_build/site/` with both language pages, CSS, JS, config, and favicon; the existing `_build/full.html`, `_build/half_horizontal.html`, `_build/half_vertical.html`, and `_build/quadrant.html` hashes were unchanged.
- `task --list` shows `site:build`, `site:dev`, `site:test`, `site:deploy`, `worker:dev`, `worker:test`, and `worker:deploy`.
- `task site:dev` served `/` and `/en/` with HTTP 200 and proxied `/api/preview` with HTTP 200. Sending SIGTERM to the command stopped both port 8788 and port 8787.
- `site:deploy` uses the `cf` Pages deployment API command (`cf pages deployments create wasserspiegel --branch main`) because `cf` 1.2 rejects legacy `cf pages deploy` direct upload.

## Task 4.5: antislop Delivery Gate

Full gate run on the built site at 320px, 768px, and 1440px, with the live Worker response and mocked loading/empty/error responses.

### Block 1: Hard Gate

- PASS R-02: no em dash in rendered German or English page text; static tests also check HTML, CSS, and JS.
- PASS R-03: no horizontal overflow at 320px, 768px, or 1440px after layout settles; all interactive elements are at least 44px wide and tall, including the PEGELONLINE link and footer links.
- PASS R-17/R-18/R-36/R-38: all shown readings come from the live API; no statistics, testimonials, uptime claims, or fake people are present.
- PASS R-23: no new logo, photo, avatar, or illustration was invented; the page reuses the plugin's existing three-wave mark and text wordmark.
- PASS R-24: every navigation and footer link has a real destination; section links are not dead.
- PASS R-25: contrast checks pass WCAG AA for all text tokens on paper and panel surfaces (ink 14.53/15.73, muted 7.24/7.84, river dark 9.15/9.91, river 6.57, rust 5.23/5.66).
- PASS R-26/R-27: the only controls are real links, the language switch, the table disclosure, and the retry button; loading, empty, populated, error, and retry states all render.
- PASS R-32/R-39: semantic `header`, `main`, `footer`, one `h1` per page, `lang`, unique titles, accessible labels, native controls, and visible keyboard focus. Tab reaches the brand link, language switch, table summary, PEGELONLINE link, and footer links with a solid outline.
- PASS R-33: no script patch or generated CSS injection; all source is checked in.
- PASS R-35: the built page was run and every interactive element was exercised in Playwright; `task test` and `task lint` pass (43 plugin examples, 0 failures; lint clean).
- PASS R-40: no third-party scripts or fonts, favicon has intrinsic size, hero content is text and live data, preview space is reserved. No unmeasured performance score is reported.

### Block 2: Purpose-Gate

- PASS R-01/R-07: paper, ink, river blue, and one rust accent; no default gradient, glow, or decorative grid. The gauge ticks serve the reading scale.
- PASS R-04/R-08: no decorative icon set or arrow spam; the wave mark is the product's existing identity.
- PASS R-06: Georgia serif display, system sans body, and monospace only for measurements and timestamps; no web fonts.
- PASS R-09/R-10/R-12/R-13: no capsule badges, glass, glow, or floating shadows.
- PASS R-14/R-05: composition is asymmetric hero plus two text-led sections and a simple availability list; no repeated card grid, bento, pricing, FAQ, or four-column footer.
- PASS R-19: motion is limited to hover/focus color transitions; reduced-motion mode resolves transition to `1e-05s`.

### Block 3: Liveliness

- PASS dials: ENERGY 1 / RHYTHM 2 / MOTION 1, matching the declared river-gauge broadsheet direction.
- PASS focal point: the live ePaper preview reading `213 cm` is the single visual focus per page.
- PASS whitespace: ruled sections and asymmetric columns separate content; no uniform card rhythm.
- PASS accent: rust appears only on focus outlines and the gauge marker.
- PASS identity motif: the three-wave mark, gauge scale, serif headline, and paper panel repeat the product's ePaper and river-gauge character.

### Block 4: Craftsmanship and Quality Locks

- PASS C-1/C-3: each section serves the product story: what Wasserspiegel shows, the live preview, and where to get it.
- PASS C-2: configured store URLs render real external links with `rel="noopener noreferrer"`; unconfigured, placeholder, and `example.com` URLs render `Bald verfügbar` / `Coming soon` with no anchor; retry repeats the request.
- PASS C-4: light paper theme is deliberate; loading, empty, error, retry, both languages, mobile, keyboard, and reduced-motion states hold.
- PASS C-5: no fabricated claims or testimonials.
- PASS R-05/R-11: no template layout or pill-everything styling.
- PASS R-15/R-16: copy is specific and plain; no generic CTA or buzzwords.
- PASS R-20/R-30: page identity is specific to Wasserspiegel rather than a clone of another product.
- PASS R-21: fixed light paper theme has a stated product reason.
- PASS R-29: palette is paper, ink, river blue, plus one rust accent.
- PASS R-31: color, layout, typography, spacing, panel treatment, and gauge scale each have a stated reason in the design.

## Task 4.4: deployment verified

- Worker `wasserspiegel-preview` deployed with `task worker:deploy` (`cf deploy`) on 2026-12-20.
- Cloudflare applied the Worker trigger route `wasserspiegel.info/api/preview` in zone `wasserspiegel.info`.
- Current Worker version ID: `6097404f-3af4-497c-9b2a-63752da35578`.
- Cloudflare Pages project `wasserspiegel` is connected to GitHub repository `wasserspiegelinfo/wasserspiegel` on production branch `main`, with no build command and destination directory `site`.
- PR #12 merged to `main` as commit `b134bdc8b144cb254699d74d8eccda0aa852b676`; Cloudflare Pages production deployment `be8edd24-0dfa-45e0-9d79-c2c78ee3884a` completed successfully.
- DNS CNAME record `wasserspiegel.info` -> `wasserspiegel.pages.dev` is proxied; the Pages custom domain `wasserspiegel.info` is `active` with HTTP validation `active`.
- Production checks via `curl --resolve wasserspiegel.info:443:104.21.83.196`:
  - `/` returned HTTP 200 with title `Wasserspiegel: Wasserstände deutscher Flüsse für TRMNL und Apps`.
  - `/en/` returned HTTP 200.
  - `/styles.css`, `/main.js`, and `/favicon.svg` returned HTTP 200 from Pages.
  - `/api/preview` returned HTTP 200 JSON from the Worker with live station `MANNHEIM`, latest `213 cm`, trends, and observations.
- The local resolver still had a negative DNS cache entry during verification, so production requests used the Cloudflare edge IP directly. Public DNS (1.1.1.1) resolves the apex correctly.
- Store URLs remain placeholders until the TRMNL recipe, Sailfish OS, and Android listings exist.
