/**
 * What a page may load, and from where. Anything not listed is refused. No
 * imports here: next.config.ts reads this file before the `@/` paths work.
 */
const CONTENT_SECURITY_POLICY: Record<string, string[]> = {
  "default-src": ["'self'"],
  // The framework starts each page with small scripts written into it.
  "script-src": ["'self'", "'unsafe-inline'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:"],
  // The build writes its smallest font files into the stylesheet.
  "font-src": ["'self'", "data:"],
  "connect-src": [
    "'self'",
    // Older Safari and TV browsers don't count live connections as 'self'.
    "wss://home.bundu.family",
    "https://weather.mukoko.com",
    // Finds the name of a place, and places by name.
    "https://nominatim.openstreetmap.org",
    // Errors, and nothing else (lib/monitoring/options.ts).
    "https://o4510681534824448.ingest.de.sentry.io",
  ],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
};

/** Vite's own tools for writing the app need more than the built app does. */
const DEVELOPMENT: Record<string, string[]> = {
  "script-src": ["'unsafe-eval'"],
  "connect-src": ["ws:"],
};

function contentSecurityPolicy(isDevelopment: boolean) {
  return Object.entries(CONTENT_SECURITY_POLICY)
    .map(([directive, sources]) => {
      const more = isDevelopment ? (DEVELOPMENT[directive] ?? []) : [];
      return [directive, ...sources, ...more].join(" ");
    })
    .join("; ");
}

/**
 * Mzizi's security headers (server-security, mzizi-registry 4b0ccc9), except
 * that this app itself needs the camera, the microphone and the place.
 */
export const securityHeaders = (isDevelopment = false) => ({
  "Content-Security-Policy": contentSecurityPolicy(isDevelopment),
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(self), microphone=(self), geolocation=(self), payment=()",
});
