import { monitoringOptions } from "@/lib/monitoring/options";
import { securityHeaders } from "@/lib/security-headers";

const allowed = (directive: string, isDevelopment = false) =>
  securityHeaders(isDevelopment)
    ["Content-Security-Policy"].split("; ")
    .find((part) => part.startsWith(`${directive} `))
    ?.split(" ")
    .slice(1) ?? [];

it("loads only local fonts and pictures, and the Turnstile script", () => {
  for (const directive of ["font-src", "img-src"]) {
    expect(allowed(directive).filter((s) => s.includes("//"))).toEqual([]);
    expect(allowed(directive)).not.toContain("https:");
  }
  expect(allowed("script-src").filter((s) => s.includes("//"))).toEqual([
    "https://challenges.cloudflare.com",
  ]);
  expect(allowed("frame-src")).toEqual(["https://challenges.cloudflare.com"]);
  expect(allowed("form-action")).toEqual(["'self'", "https://formspree.io"]);
  expect(allowed("script-src")).not.toContain("'unsafe-eval'");
  // The sealed chat needs WebAssembly, and only that.
  expect(allowed("script-src")).toContain("'wasm-unsafe-eval'");
});

it("lets the page reach what it talks to, and nothing else", () => {
  const sources = allowed("connect-src");
  // Without this, errors would stop arriving and nobody would notice.
  expect(sources).toContain(new URL(monitoringOptions.dsn).origin);
  expect(sources).toContain("wss://home.bundu.family");
  expect(sources).not.toContain("https:");
});

it("can't be shown inside another site", () => {
  expect(allowed("frame-ancestors")).toEqual(["'none'"]);
  expect(securityHeaders()["X-Frame-Options"]).toBe("DENY");
});

it("keeps the camera, microphone and place for calls and weather", () => {
  const policy = securityHeaders()["Permissions-Policy"];
  for (const feature of ["camera", "microphone", "geolocation"]) {
    expect(policy).toContain(`${feature}=(self)`);
  }
});

it("loosens only what the development server needs", () => {
  expect(allowed("script-src", true)).toContain("'unsafe-eval'");
  expect(allowed("frame-ancestors", true)).toEqual(["'none'"]);
});
