import * as Sentry from "@sentry/react";
import { monitoringOptions } from "@/lib/monitoring/options";

/** Runs before the app starts, on every page. */
Sentry.init({
  ...monitoringOptions,
  integrations: (defaults) =>
    // Would count every visit, not only errors.
    defaults.filter(({ name }) => name !== "BrowserSession"),
});
