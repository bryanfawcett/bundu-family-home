// The P0 guards from mukoko-home#30's acceptance criteria. Run after the
// build (`npm test` does); fails with a list of every problem found.
//
// 1. No database binding of any kind in wrangler.jsonc, in any env (the
//    same guard as mukoko-api's check-no-db).
// 2. Service bindings only to the weather backend Workers. Never to
//    mukoko-api (api.mukoko.com is for external consumers; decision H3).
// 3. No server-only or retired dependency in package.json or in the
//    shipped bundles (dist/ and worker/build/): mongoose, nano, Supabase,
//    the Anthropic SDK, Stytch.
// 4. No direct AI (owner, 2026-10-08: "The worker ai should be served to
//    the backend only and any surface comes through the backend connection
//    not directly from cloudflare."): no Workers AI binding, no AI Gateway
//    URL and no AI token name in wrangler.jsonc, the Worker's source or
//    the bundles. Shamwari reaches home through the backend only.
//    (worker/tests/no_direct_ai.rs holds the Rust side to the same rule.)
// 5. No direct provider call (owner: the frontend talks only to its own
//    Worker; the Worker reaches data through the weather Workers or the
//    Nyuchi API): no market-data, FX, geocoding, IP-lookup or weather
//    provider host in the Astro source, the Worker, the crates or the
//    bundles. The legacy app's Yahoo, Polygon, Frankfurter, Nominatim,
//    ipapi and OpenWeatherMap calls stay in the legacy app.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const problems = [];

/** JSONC to JSON: drop comments and trailing commas, leave strings alone. */
function parseJsonc(text) {
  let out = "";
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === "\\") out += text[++i];
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (c === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i + 2) + 1;
    } else {
      out += c;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

const DB_KEYS = [
  "d1_databases",
  "kv_namespaces",
  "r2_buckets",
  "hyperdrive",
  "durable_objects",
  "vectorize",
  "analytics_engine_datasets",
];
const AI_KEYS = ["ai", "ai_gateway"];
const ALLOWED_SERVICE = /^mukoko-weather-[a-z-]+$/;

const config = parseJsonc(readFileSync("wrangler.jsonc", "utf8"));
const scopes = [["(top level)", config]];
for (const [name, env] of Object.entries(config.env ?? {})) {
  scopes.push([`env.${name}`, env]);
}
for (const [where, scope] of scopes) {
  for (const k of DB_KEYS) {
    if (scope[k] !== undefined) problems.push(`${where}: ${k} is not allowed`);
  }
  for (const k of AI_KEYS) {
    if (scope[k] !== undefined) {
      problems.push(
        `${where}: an "${k}" binding is not allowed (AI goes through the backend)`,
      );
    }
  }
  for (const s of scope.services ?? []) {
    if (!ALLOWED_SERVICE.test(s.service)) {
      problems.push(
        `${where}: service binding ${s.binding} → ${s.service} is not a weather backend Worker`,
      );
    }
  }
}

const FORBIDDEN = [
  "mongoose",
  "mongodb",
  "nano",
  "@supabase/supabase-js",
  "@anthropic-ai/",
  "stytch",
  "@stytch/",
];
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
for (const dep of Object.keys({
  ...pkg.dependencies,
  ...pkg.devDependencies,
})) {
  if (FORBIDDEN.some((f) => dep === f || dep.startsWith(f))) {
    problems.push(`package.json: ${dep} is not allowed`);
  }
}

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}
const bundles = [...files("dist"), ...files("worker/build")].filter((f) =>
  /\.(m?js|html)$/.test(f),
);
if (bundles.length === 0) problems.push("no build output: run npm run build");
const IMPORTS = /(?:from\s*|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g;
for (const f of bundles) {
  const text = readFileSync(f, "utf8");
  for (const [, spec] of text.matchAll(IMPORTS)) {
    if (FORBIDDEN.some((x) => spec === x || spec.startsWith(x))) {
      problems.push(`${f}: imports ${spec}`);
    }
    if (spec.startsWith("node:")) problems.push(`${f}: imports ${spec}`);
  }
}

// Assembled so this file does not match its own check.
const AI_PATTERNS = [
  new RegExp(["gateway", "ai", "cloudflare", "com"].join("\\."), "i"),
  new RegExp(
    "\\b(" +
      [
        "CF_AIG_TOKEN",
        "AIG_TOKEN",
        "AI_GATEWAY_(TOKEN|KEY|ID)",
        "CLOUDFLARE_AI_(GATEWAY_)?TOKEN",
        "WORKERS_AI_TOKEN",
        "SHAMWARI_(AI_)?(GATEWAY_)?TOKEN",
      ].join("|") +
      ")\\b",
  ),
];
const sources = [
  "wrangler.jsonc",
  ...files("worker/src"),
  ...files("crates"),
  ...files("src"),
  ...bundles,
];
for (const f of sources) {
  const text = readFileSync(f, "utf8");
  for (const re of AI_PATTERNS) {
    const m = text.match(re);
    if (m) problems.push(`${f}: "${m[0]}": AI must come through the backend`);
  }
}

// Assembled so this file does not match its own check.
const PROVIDERS = [
  ["finance", "yahoo", "com"],
  ["api", "polygon", "io"],
  ["frankfurter", "dev"],
  ["frankfurter", "app"],
  ["nominatim", "openstreetmap", "org"],
  ["ipapi", "co"],
  ["api", "openweathermap", "org"],
  ["api", "tomorrow", "io"],
  ["api", "open-meteo", "com"],
].map((parts) => new RegExp(parts.join("\\."), "i"));
for (const f of sources) {
  const text = readFileSync(f, "utf8");
  for (const re of PROVIDERS) {
    const m = text.match(re);
    if (m) {
      problems.push(
        `${f}: "${m[0]}": data comes through the Worker's backends, never a provider`,
      );
    }
  }
}

if (problems.length) {
  console.error(
    "Guards failed:\n" + problems.map((p) => `  - ${p}`).join("\n"),
  );
  process.exit(1);
}
console.log(
  `Guards passed: ${scopes.length} wrangler scopes, ${bundles.length} bundle files.`,
);
