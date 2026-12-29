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
    observability: {
      // A sign-in comes back with its code in the address, so keep only the path.
      // vinext notes the address itself too: patches/vinext@1.4.9.patch.
      redactQueryString: true,
      // A log of each request would hold the caller's internet address and map
      // position. The trace below records the request without them.
      logs: { enabled: true, invocationLogs: false },
      // Every request, and what it called: the family's rooms, the servers API,
      // Cloudflare Realtime. Few enough that none need leaving out.
      traces: { enabled: true, headSamplingRate: 1 },
      issues: { enabled: true },
    },
    exports: {
      // One per family: tells its screens when something changed.
      FamilyRoom: exports.durableObject({ storage: "sqlite" }),
      // One per family: which devices may read its sealed chat. Not in use yet.
      SealRoom: exports.durableObject({ storage: "sqlite" }),
      // One per family: who is on its video call right now.
      CallRoom: exports.durableObject({ storage: "sqlite" }),
      // One per family: the themes it has uploaded.
      ThemeBox: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      ASSETS: bindings.assets(),
      FAMILY_ROOM: bindings.durableObject({
        worker: "bundu-family-home",
        exportName: "FamilyRoom",
      }),
      CALL_ROOM: bindings.durableObject({
        worker: "bundu-family-home",
        exportName: "CallRoom",
      }),
      SEAL_ROOM: bindings.durableObject({
        worker: "bundu-family-home",
        exportName: "SealRoom",
      }),
      // Mukoko's servers API, which keeps the messages, over a private route.
      // The name says which app is asking, so that the key can go later.
      SERVERS_API: bindings.worker({
        worker: "nyuchi-servers-api-edge",
        props: { caller: "bundu-family-home" },
      }),
      // Mukoko Weather, over a private route too.
      WEATHER_API: bindings.worker({ worker: "mukoko-weather-api" }),
      THEME_BOX: bindings.durableObject({
        worker: "bundu-family-home",
        exportName: "ThemeBox",
      }),
      // How often one internet address may ask to sign in, a minute. A waiting
      // TV asks twelve times. The number is this Worker's own in the account.
      SIGN_IN_LIMIT: bindings.rateLimit({
        namespace: "20261224",
        simple: { limit: 120, period: 60 },
      }),
      // The family's photos. Private: only this Worker reads it.
      PHOTOS: bindings.r2({ name: "bundu-family-photos" }),
      // Tells us, and only us, that someone asked to have their account deleted.
      EMAIL: bindings.sendEmail({
        destinationAddress: "hello@nyuchi.com",
        allowedSenderAddresses: ["family@bundu.org"],
      }),
      // Created on the first deploy.
      VINEXT_KV_CACHE: bindings.kv(),
      // Set in Cloudflare, not here: which families may sign in is nobody
      // else's business. Without both, the app stays closed.
      WORKOS_CLIENT_ID: bindings.secret(),
      FAMILY_ORGANIZATION_IDS: bindings.secret(),
      // This app's own key for the servers API.
      SERVERS_API_KEY: bindings.secret(),
      // Where invited testers install the Android app. TESTFLIGHT_URL joins it
      // here once there is one: a deploy fails while a declared one isn't set.
      PLAY_TEST_URL: bindings.secret(),
      // Cloudflare Realtime, which carries video calls.
      REALTIME_APP_ID: bindings.secret(),
      REALTIME_APP_SECRET: bindings.secret(),
      REALTIME_TURN_KEY_ID: bindings.secret(),
      REALTIME_TURN_KEY_SECRET: bindings.secret(),
    },
  }),
});
