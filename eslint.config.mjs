import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Build output.
    "dist/**",
    ".vinext/**",
    ".cloudflare/**",
    // The Cloudflare rebuild (mukoko-home#30) has its own checks in edge/.
    "edge/**",
    // The Google TV app has its own checks in tv/.
    "tv/**",
    // Made by seal/build-web.sh.
    "lib/family/sealed/wasm/**",
  ]),
]);

export default eslintConfig;
