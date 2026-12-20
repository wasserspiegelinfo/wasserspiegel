---
name: TRMNL Recipe Checklist
description: Review a TRMNL plugin branch or PR against TRMNL's recipe publishing checklist from trmnl.com/blog/plugin-recipe-publishing-tips. Use when asked to audit recipe readiness, run the TRMNL checklist, or review a plugin before submitting it as a public recipe.
---

# TRMNL Recipe Checklist Review

Source: [A Checklist for Turning a Private Plugin into a Recipe for Others](https://trmnl.com/blog/plugin-recipe-publishing-tips) by Mario Lurig (TRMNL, updated 2026-12-02).

Review the target PR/branch read-only unless the user explicitly asks for fixes. Inspect the plugin settings, markups, tests, lint/build output, and hosted plugin state where available. Report each item as **Pass**, **Warning**, **Fail**, or **N/A**, with concrete file/line or command evidence.

## 1. Plugin Ecosystem

- [ ] **Distinct value:** The recipe is clearly different from existing recipes, or improves an existing one; similar topic with a different data source is acceptable.
- [ ] **Depth over variation:** Variations that share a data source are handled with form fields in one recipe rather than separate recipes.
- [ ] **Family friendly by default:** Any potentially sensitive language/content in an external data source is filtered off by default; otherwise the recipe should be unlisted or use the appropriate category.

## 2. Form Fields

- [ ] **Author contact:** `author_bio` gives at least one real way to contact the author (email, GitHub, or learn-more URL); Discord alone is not enough.
- [ ] **Categories:** Appropriate TRMNL categories are chosen for the plugin (usually in the publishing UI/settings).
- [ ] **Field defaults/placeholders:** `default` and `placeholder` are used appropriately; do not include erroneous `optional: false` fields (`optional` only needs to be present when `true`).
- [ ] **Links:** Links in field descriptions use HTML `<a href="...">` (with appropriate `class="underline"`) instead of plain-text URLs; use `<br/>` where line breaks are intended.
- [ ] **Fields actually work:** Every form field is saved/tested and produces the expected polling URL, Liquid value, or logic; select options use readable `"Label":"value"` pairs where helpful; truthy values (`yes`, `true`, `1`) behave correctly in Liquid.
- [ ] **No personal data leak:** Preview/demo data contains no personal secrets or IDs; if the API needs credentials/private data, recipe master uses demo data or a documented demo mechanism.

## 3. Plugin Strategy

### Polling

- [ ] **URL parses logically:** Polling URL is valid and resolves to a public (or documented) endpoint; if authorization is required, setup links/instructions are in form fields.
- [ ] **No forced randomized/fresh data:** If the plugin only wants stable demo data, consider TRMNL's example data or static strategy with on-demand refresh instead of forcing a fresh/random response.

### Webhook

- [ ] **If webhook:** Extra user setup steps are explained or linked in the `author_bio` field, usually to a clear GitHub project README.

### Static

- [ ] **If static:** No extra review expected unless other issues require it.

### Plugin Merge

- [ ] **If plugin merge:** Uses `plugin_instance_select` so users can pick the source plugin easily, with instructions in `author_bio`.

## 4. Markup

- [ ] **Framework/Liquid first:** Prefer TRMNL Framework classes and Liquid logic; CSS/JS only where they reach their limit.
- [ ] **No async API calls in markup:** Renderer waits no more than 5 seconds; use polling URLs or Serverless instead.
- [ ] **Unique chart identifier:** Every chart has a unique class/id (for example with the `append_random` filter).
- [ ] **No page-load wait:** Avoid JavaScript waiting for page load; use `DOMContentLoaded`/framework readiness patterns documented by TRMNL.
- [ ] **No inline `opacity`:** Use Framework grayscale classes (for example `text--black 2bit:text--gray-30 4bit:text--gray-20`) instead.
- [ ] **No unnecessary custom fonts:** Stick to Framework fonts unless a custom font is essential for legibility.
- [ ] **No low-contrast gray label trap:** `label label--small label--gray` needs `1bit:text--black` (or equivalent) for TRMNL OG 1-bit readability.

## 5. Layouts

- [ ] **Every view previewed:** Check `full`, `half_horizontal`, `half_vertical`, and `quadrant` on TRMNL OG and TRMNL X in landscape, plus TRMNL X in portrait.
- [ ] **Mostly content:** Screens are mostly content rather than whitespace.
- [ ] **Nothing unintentionally cut off:** No horizontal text/value clipping or vertical content pushed off-screen at larger sizes.
- [ ] **Responsive classes:** Uses `lg:`, `portrait:`, grid/flex reflow, `value` size steps, or clamping where needed.
- [ ] **Overflow protection:** Uses Liquid `truncate`, `data-clamp`, overflow/table-overflow utilities, or `forloop.index` + responsive visibility for variable-length/long content.
- [ ] **Chart sizing:** Prefer `height: null` so the chart fills its container and other markup controls the available space (unless a documented fixed-size chart is intentional and verified).
- [ ] **Liquid templates reuse data correctly:** Any data used inside a Liquid template is explicitly passed in, including `trmnl` native variables if used.

## 6. The Little Things

- [ ] **Title bar image:** Do not use the default TRMNL docs logo from `trmnl.com/images/plugins/trmnl--render.svg`; use an image appropriate for the data source. Be cautious with emoji.
- [ ] **Reliable static images:** Inline critical static images inside the markup or use a reliable hosted copy rather than an external URL likely to disappear.
- [ ] **Keep it DRY:** Repeated markup (such as title bars/layout fragments) is extracted to the Shared view or templates where practical.

## Required Verification Commands

Run where the repository provides them (for this project: `task lint`, `task test`, `task build`); also inspect hosted plugin settings/markups and previews/screenshots if the plugin is connected to TRMNL MCP.

## Output Format

Return a concise table or grouped list:

| Area | Check | Result | Evidence / Finding |
| --- | --- | --- | --- |

Then list **Blocking findings**, **Warnings/nice-to-haves**, and **Manual TRMNL UI actions** (for things only editable in the TRMNL web UI).
