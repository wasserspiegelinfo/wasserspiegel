---
name: TRMNL Tricks
description: Practical TRMNL plugin tricks and snippets from github.com/yunruse/trmnl-tricks — plugin metadata/forms, webhooks, Liquid filters and timezone handling, Framework CSS tweaks, and QR codes. Use when building or debugging TRMNL plugins and recipes.
---

# TRMNL Tips and Tricks

Distilled from [yunruse/trmnl-tricks](https://github.com/yunruse/trmnl-tricks) (README commit `c67c2dc`). Source author: Mia (Daily Tarot, Daily Rituals, Toki Pona Word of the Day, etc.).

Use these as patterns, not rules: verify current TRMNL/Framework docs when behavior matters, especially older widget dimensions.

## Plugin Metadata

- **Developer Edition is per device.** It is required to fork a plugin; multiple devices need their own Developer Edition (or official BYOD workaround).
- **Prefer installing over forking.** Installation supports custom forms without Developer Edition and receives automatic recipe updates. Fork only to modify behavior.
- **Form variables in plugin settings:** use `{{variables}}` from custom forms directly in polling URLs/headers/settings; `trmnl` native variables are available too.
- **Custom HTML in form fields:** limited HTML subset in descriptions/help text: `<br>`, `<strong>`/`<b>`, `<a>` with `class`, `href`, `target="_blank"`. Useful for warnings, links, and line breaks.
- **Fetching official plugin data (forking):**
  - Polling URL: `https://usetrmnl.com/api/plugin_settings/{{plugin_id}}/data`
  - Polling header: `authorization=bearer {{user_auth_token}}`
  - `{{plugin_id}}` is the plugin instance ID; `{{user_auth_token}}` is on the TRMNL account tab.
- **Webhook POST:**
  ```python
  import requests
  URL = f"https://usetrmnl.com/api/custom_plugins/{your_plugin_uuid}"
  data = {"my_data": {"a": 1, "b": [1, 2, 3]}, "foo": "long string"}
  requests.post(URL, json={"merge_variables": data})
  ```
  - Send at most once every five minutes; `429` means too frequent.
  - `200` response has a `message` key: `null` is success; otherwise it explains the problem.
  - `merge_variables` payload limit is about **2 KiB** (`len(json.dumps(data)) < 2050`).

### Webhook size tricks

- **`merge_strategy: "deep_merge"`** merges nested dictionaries by key instead of replacing the variable.
  ```python
  requests.post(URL, json={"merge_variables": {"a": {"b": {"second": 2}}}, "merge_strategy": "deep_merge"})
  ```
- **`merge_strategy: "stream"`** appends top-level arrays; add `stream_limit` to keep only the tail.
  ```python
  requests.post(URL, json={"merge_variables": {"a": [8, 9]}, "merge_strategy": "stream", "stream_limit": 4})
  ```
- Reduce whitespace in JSON, rename/unpack long keys, or **zlib-compress + base64** English/JSON text for webhook transport. Compression cannot be decoded in Liquid; decode in JavaScript with pako:
  ```html
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pako/2.1.0/pako.min.js"></script>
  <script>
    const decompress = blob => window.pako.inflate(
      Uint8Array.from(atob(blob), c => c.charCodeAt(0)), { to: 'string' });
    document.querySelector('#myElement').innerText = decompress({{myText | json}});
  </script>
  ```

## Liquid Rendering

### Timezone handling

TRMNL provides UTC timestamp and user UTC offset:

```liquid
{% assign time = trmnl.system.timestamp_utc | plus: trmnl.user.utc_offset | date: "%F %T%z" %}
```

In JavaScript:

```js
const NOW = new Date(new Date().valueOf() + {{trmnl.user.utc_offset}} * 1000);
```

JavaScript still assumes UTC; test time-sensitive output carefully.

### Passing variables to JavaScript

Use Liquid's `json` filter instead of manual iteration/parsing:

```js
let some_list = JSON.parse(`{{data.my_list | json}}`)
```

### Liquid filters/operators

- Chain filters with defaults/prepends/appends:
  ```liquid
  {% assign foo = data.first_name | default: "No name found" | prepend: "Hi, " | append: "!" %}
  ```
- Control flow supports `continue`, `cycle`, comparisons, `modulo`, `at_most`:
  ```liquid
  {% for i in (1..10) %}
    {% assign i2 = i | modulo: 2 %}
    {% if i < 3 %}{% continue %}
    {% elsif i == 5 %} (high five!)
    {% elsif i2 == 1 %}{{ i | at_most: 7 }} and
    {% else %}{% cycle 'boots and ', 'cats and ' %}
    {% endif %}
  {% endfor %}
  ```
- Use `{% liquid ... %}` blocks to avoid verbose tag syntax:
  ```liquid
  {% liquid
     for i in numbers
       assign i2 = i | modulo: 2
       if i < 3
         continue
       elsif i == 5
         echo "(high five!) "
       elsif i2 == 1
         echo i | at_most: 7
         echo " and "
       else
         cycle 'boots and ', 'cats and '
       endif
     endfor
  %}
  ```

### Widget dimensions (legacy reference)

Original trick notes these canvas dimensions; verify against current Framework/docs before depending on them:

```html
<!-- Full -->
{% assign width=780 %}{% assign height=460 %}
<!-- Half-horizontal -->
{% assign width=780 %}{% assign height=225 %}
<!-- Half-vertical -->
{% assign width=400 %}{% assign height=460 %}
<!-- Quadrant -->
{% assign width=400 %}{% assign height=235 %}
```

## TRMNL Framework Snippets

- **Vertical/rotated item index:**
  ```css
  .index {
    writing-mode: vertical-rl;
    text-orientation: mixed;
  }
  ```
- **Word-based clamping instead of letter-based:** add `clamp--nicely` and:
  ```css
  .clamp--nicely {
    word-break: normal !important;
  }
  ```
- **QR codes:** include qrcode.js, `scripts/qr.js` (from this skill directory), and `<qr>` elements. The companion script is adapted from TRMNL recipe 14428; original CDN copy is at `https://cdn.jsdelivr.net/gh/yunruse/trmnl-tricks/QR.js`.
  ```html
  <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"
    integrity="sha512-CNgIRecGo7nphbeZ04Sc13ka07paqdeTu0WR1IM4kNcpmBAUSHSQX0FslNhTDadL4O5SAGapGt4FodqL8My0mA=="
    crossorigin="anonymous" referrerpolicy="no-referrer" defer></script>
  <script src="https://cdn.jsdelivr.net/gh/yunruse/trmnl-tricks/QR.js" defer></script>
  <style>
    qr img { display: inline !important; border: 10px solid white; }
  </style>
  ```
  A local copy of the helper is available in this skill at `scripts/qr.js` if you prefer to inline it instead of using the CDN.
  - Basic text/URL: `<qr>HTTPS://EXAMPLE.COM</qr>` (all-caps URLs take less QR space; shorteners help on tiny screens).
  - Attributes: `qr-email-address`, `qr-telephone`, `qr-sms-number` (+ optional `qr-sms-message`), `qr-wifi-ssid` + `qr-wifi-password` (+ optional `qr-wifi-encryption`, default WPA; bare `qr-wifi-hidden`), `qr-apple-shortcut` (name).
  - Optional `qr-mode` overrides mode detection; `qr-correction` accepts `L`/`M`/`Q`/`H`; `qr-color-dark` also controls light color in the original script (be careful — see companion script).
