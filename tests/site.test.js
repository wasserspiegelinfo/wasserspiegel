import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { STORE_LINKS } from "../site/config.js";
import { getStoreLinkState } from "../site/main.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const pages = {
  de: {
    path: "site/index.html",
    lang: "de",
    canonical: "https://wasserspiegel.info/",
    switchHref: "/en/",
    switchLang: "en",
    comingSoon: "Bald verfügbar",
  },
  en: {
    path: "site/en/index.html",
    lang: "en",
    canonical: "https://wasserspiegel.info/en/",
    switchHref: "/",
    switchLang: "de",
    comingSoon: "Coming soon",
  },
};

function read(relativePath) {
  return readFileSync(`${root}${relativePath}`, "utf8");
}

test("store link config exposes the three expected slots", () => {
  assert.deepEqual(Object.keys(STORE_LINKS).sort(), ["android", "sailfish", "trmnl"]);
});

test("valid HTTP and HTTPS store URLs become external links", () => {
  assert.deepEqual(
    getStoreLinkState("https://trmnl.com/recipes/wasserspiegel"),
    { kind: "link", href: "https://trmnl.com/recipes/wasserspiegel" },
  );
  assert.deepEqual(
    getStoreLinkState(" http://localhost:8080/store "),
    { kind: "link", href: "http://localhost:8080/store" },
  );
});

test("empty, placeholder, and invalid store URLs stay coming soon", () => {
  for (const value of [
    "",
    "   ",
    "TODO",
    "https://example.com/trmnl",
    "https://wasserspiegel.info/placeholder",
    "javascript:alert(1)",
    "ftp://example.com/app",
    "not a url",
    null,
  ]) {
    assert.deepEqual(getStoreLinkState(value), { kind: "coming-soon" });
  }
});

for (const [name, page] of Object.entries(pages)) {
  test(`${name} page has language, metadata, and alternate links`, () => {
    const html = read(page.path);

    assert.match(html, new RegExp(`<html lang="${page.lang}">`));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]+">/);
    assert.match(html, new RegExp(`<link rel="canonical" href="${page.canonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">`));
    assert.match(html, /<link rel="alternate" hreflang="de" href="https:\/\/wasserspiegel\.info\/">/);
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/wasserspiegel\.info\/en\/">/);
    assert.match(html, /<link rel="alternate" hreflang="x-default" href="https:\/\/wasserspiegel\.info\/">/);
    assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  });

  test(`${name} page has landmarks, one h1, and a language switch`, () => {
    const html = read(page.path);

    assert.match(html, /<header\b/);
    assert.match(html, /<main\b/);
    assert.match(html, /<footer\b/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(html, /<nav class="lang-switch"/);
    assert.match(html, new RegExp(`<a href="${page.switchHref}" hreflang="${page.switchLang}"`));
  });

  test(`${name} page has honest coming-soon store slots`, () => {
    const html = read(page.path);
    const slots = [...html.matchAll(/<span[^>]*data-store-link="(trmnl|sailfish|android)"[^>]*>[\s\S]*?<\/span>/g)];

    assert.equal(slots.length, 3);
    for (const match of slots) {
      assert.match(match[0], new RegExp(page.comingSoon));
      assert.doesNotMatch(match[0], /<a\b/);
    }
  });

  test(`${name} page has a reserved preview region and no em dashes`, () => {
    const html = read(page.path);

    assert.match(html, /data-preview-region/);
    assert.match(html, /data-preview-state="loading"/);
    assert.doesNotMatch(html, /—/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:\/\//);
  });

  test(`${name} page links only to real destinations`, () => {
    const html = read(page.path);
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

    for (const href of hrefs) {
      assert.match(href, /^(https?:\/\/|\/|#)/, `unexpected href: ${href}`);
      assert.doesNotMatch(href, /TODO|example\.com/i);
    }
  });
}

test("shared styles define the paper palette, focus, and reduced motion", () => {
  const css = read("site/styles.css");

  for (const token of ["--paper: #f3efe3", "--ink: #16201c", "--river: #0d5c70", "--rust: #a84324"]) {
    assert.match(css, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(css, /color-scheme: light/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /—/);
});
