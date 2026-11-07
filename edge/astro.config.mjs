// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

/**
 * home.mukoko.com, the Astro half (mirrors mukoko-dev/super-app-web).
 *
 * Static output. Shells under `/tpl/` carry `{{placeholders}}` that the Rust
 * Worker (`worker/`) fills per request; it never serves `/tpl/` itself.
 *
 * One difference from super-app-web (mukoko-home#30, decision H1): wall mode
 * has one island script (`src/scripts/wall.ts`: refresh and the screen wake
 * lock). Astro bundles it to a file under `/_assets/`, never inline
 * (`assetsInlineLimit: 0`), so the CSP can stay `script-src 'self'`.
 *
 * `format: "file"` gives the Worker stable shell paths (`/tpl/home.html`).
 * Stylesheets are never inlined, so the CSP can stay `style-src 'self'`.
 */
export default defineConfig({
  output: "static",
  site: "https://home.mukoko.com",
  build: {
    format: "file",
    inlineStylesheets: "never",
    assets: "_assets",
  },
  vite: {
    // @tailwindcss/vite types its plugin against the real `vite`; here `vite` is
    // vite-plus's alias, so the two Plugin types never unify (TS2321/TS2322).
    plugins: [/** @type {any} */ (tailwindcss())],
    build: { assetsInlineLimit: 0 },
  },
  devToolbar: { enabled: false },
});
