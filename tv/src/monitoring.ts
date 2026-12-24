import * as Sentry from "@sentry/react-native";
import { scrubEvent } from "../../lib/monitoring/scrub";

/**
 * Faults in the app go to Sentry, and nothing else: no timings, session
 * counts, breadcrumbs or pictures of the screen. The site inside the Google TV
 * app reports its own (lib/monitoring). The privacy page and the store forms
 * say so, so change them first.
 */
Sentry.init({
  // Not a secret: it can only send errors, never read them.
  dsn: "https://13bda82e82f5fc56b7ab3c8ba78af24a@o4510681534824448.ingest.de.sentry.io/4512655357050960",
  // Builds with made-up data are only for trying things, often on a simulator.
  enabled: !__DEV__ && !process.env.EXPO_PUBLIC_SAMPLE,
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  enableAutoSessionTracking: false,
  enableAutoPerformanceTracing: false,
  enableCaptureFailedRequests: false,
  attachScreenshot: false,
  attachViewHierarchy: false,
  sendClientReports: false,
  tracePropagationTargets: [],
  beforeSend: scrubEvent,
});

export function report(message: string) {
  Sentry.captureMessage(message, "error");
}
