import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    // Workers Builds deploys to the Worker of this name.
    name: "bundu-family-home",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-24",
    domains: ["home.bundu.family"],
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    observability: { enabled: true },
    env: {
      ASSETS: bindings.assets(),
      // Created on the first deploy.
      VINEXT_KV_CACHE: bindings.kv(),
      // Set in Cloudflare, not here: which families may sign in is nobody
      // else's business. Without both, the app stays closed.
      WORKOS_CLIENT_ID: bindings.secret(),
      FAMILY_ORGANIZATION_IDS: bindings.secret(),
    },
  }),
});
