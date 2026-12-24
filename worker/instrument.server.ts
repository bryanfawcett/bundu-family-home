import { defineCloudflareOptions } from "@sentry/cloudflare";
import { monitoringOptions } from "@/lib/monitoring/options";

/** Sentry's Vite plugin finds this file by its name and place. */
export default defineCloudflareOptions(() => monitoringOptions);
