import { defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "wasserspiegel-preview",
    entrypoint: "./index.js",
    compatibilityDate: "2026-12-20",
    cache: { enabled: true },
    triggers: [
      triggers.fetch({
        pattern: "wasserspiegel.info/api/preview*",
        zone: "wasserspiegel.info",
      }),
    ],
  },
});
