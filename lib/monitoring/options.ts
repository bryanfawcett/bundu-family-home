import type { ExhaustiveDataCollection } from "@sentry/core";
import { scrubEvent } from "./scrub";

declare const __APP_RELEASE__: string;

/** The commit being deployed. Empty everywhere but in a deployed build. */
const release = typeof __APP_RELEASE__ === "string" ? __APP_RELEASE__ : "";

/**
 * Errors only: no timings, logs, session counts or recordings. The privacy
 * page and the store forms say so, so change them first.
 */
export const monitoringOptions = {
  // Not a secret: it can only send errors, never read them.
  dsn: "https://d57c5f4c3a2e3a1ffcea0e42509df1bd@o4510681534824448.ingest.de.sentry.io/4512655356985424",
  release,
  enabled: release !== "",
  environment: "production",
  maxBreadcrumbs: 0,
  sendClientReports: false,
  // Weather, news and the like have no use for Sentry's request headers.
  tracePropagationTargets: [],
  beforeSend: scrubEvent,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  } satisfies ExhaustiveDataCollection,
};
