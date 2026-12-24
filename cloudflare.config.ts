import { bindings, defineConfig, defineWorker, exports } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    // Workers Builds deploys to the Worker of this name.
    name: "bundu-family-home",
    entrypoint: "./worker/index.ts",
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
    exports: {
      // One per family: tells its screens when something changed.
      FamilyRoom: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      ASSETS: bindings.assets(),
      FAMILY_ROOM: bindings.durableObject({
        worker: "bundu-family-home",
        exportName: "FamilyRoom",
      }),
      // Mukoko's servers API, which keeps the messages, over a private route.
      SERVERS_API: bindings.worker({ worker: "nyuchi-servers-api-edge" }),
      // Created on the first deploy.
      VINEXT_KV_CACHE: bindings.kv(),
      // Set in Cloudflare, not here: which families may sign in is nobody
      // else's business. Without both, the app stays closed.
      WORKOS_CLIENT_ID: bindings.secret(),
      FAMILY_ORGANIZATION_IDS: bindings.secret(),
      // This app's own key for the servers API.
      SERVERS_API_KEY: bindings.secret(),
    },
  }),
});
