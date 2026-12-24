// The Worker build, and the org's standard check, lint and format settings.
// See nyuchi/.github/.github/workflows/reusable-vite-plus.yml.
import { defineConfig } from "vite-plus";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { sentryCloudflareVitePlugin } from "@sentry/cloudflare/vite";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";

export default defineConfig({
  // `vp check` reads ONLY this block, not .oxfmtrc.json. These values mirror
  // nyuchi/.github/.oxfmtrc.json, which the org-required `vite-plus / fmt`
  // job uses on Markdown and JSON. Keep the two identical: two formatters
  // with different settings on one file can never both pass.
  fmt: {
    printWidth: 80,
    proseWrap: "preserve",
    tabWidth: 2,
    useTabs: false,
    endOfLine: "lf",
    trailingComma: "all",
    sortPackageJson: false,
    // The Cloudflare rebuild (mukoko-home#30) has its own Vite+ config and
    // checks in edge/ (.github/workflows/edge-vite-plus.yml).
    ignorePatterns: [
      "edge/**",
      "tv/pnpm-lock.yaml",
      // Made by seal/build-web.sh.
      "lib/family/sealed/wasm/**",
    ],
    overrides: [
      {
        files: ["*.md", "*.mdx"],
        options: { embeddedLanguageFormatting: "off" },
      },
    ],
  },
  lint: {
    // Without typeCheck, `vp check` is oxlint only and passes type errors.
    options: { typeAware: true, typeCheck: true },
    // The Google TV app has its own dependencies and type check in tv/.
    ignorePatterns: ["edge/**", "tv/**", "lib/family/sealed/wasm/**"],
  },
  // The app itself: Next.js code, built by vinext to run on a Worker.
  plugins: [
    // Keeps news, exchange rates and share prices for a few minutes, so a
    // display doesn't fetch them from the source every time it refreshes.
    vinext({ cache: { data: kvDataAdapter() } }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
    // Wraps the Worker and its Durable Objects, with the options in
    // worker/instrument.server.ts.
    sentryCloudflareVitePlugin({ buildTimeInstrumentation: false }),
  ],
  define: {
    // Workers Builds sets this. Without it, nothing is sent to Sentry.
    __APP_RELEASE__: JSON.stringify(process.env.WORKERS_CI_COMMIT_SHA ?? ""),
  },
  environments: {
    // The code is public, so Sentry can read these from the site and point at
    // the real line. Browsers fetch them only for their developer tools.
    client: { build: { sourcemap: true } },
    // Nobody can fetch the Worker's own code, so it keeps its names instead.
    rsc: { build: { minify: false } },
    ssr: { build: { minify: false } },
  },
});
