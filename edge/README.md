# Mukoko Home on Cloudflare (`edge/`)

The rebuild of home.mukoko.com on Cloudflare Workers, tracked in
[#30](https://github.com/mukoko-dev/mukoko-home/issues/30). It mirrors the
structure of [super-app-web](https://github.com/mukoko-dev/super-app-web)
(app.mukoko.com): Astro for the pages and shells, Rust (workers-rs) for the
Worker, one Cargo workspace, one `npm run build`.

This directory lives next to the Next.js app at the repo root, which keeps
building and deploying on Vercel at home.mukoko.com until cutover (P5). The
root's ESLint, Jest, TypeScript, Vite+ and Vercel configs ignore `edge/`.

## Layout

| Path                     | What it is                                                                     |
| ------------------------ | ------------------------------------------------------------------------------ |
| `src/`                   | Astro: `pages/404.astro`, the shells in `pages/tpl/`, the layout, the styles   |
| `src/scripts/wall.ts`    | the one island script (wall-mode refresh and the screen wake lock; H1)         |
| `crates/core/`           | plain Rust: the route table and the BFF's backend map, tested natively         |
| `crates/shell/`          | fills the shells' `{{placeholders}}`, HTML-escaped (copied from super-app-web) |
| `worker/`                | the workers-rs Worker: WorkOS sign-in, the session, the shells, the BFF        |
| `scripts/`               | `build-worker.sh` (worker-build) and `check-guards.mjs` (the P0 guards)        |
| `tests/e2e.test.ts`      | the Worker under `wrangler dev`, with a stand-in weather backend               |
| `tests/stub-weather-api` | that stand-in (never deployed)                                                 |
| `wrangler.jsonc`         | the Worker: ASSETS with `run_worker_first`, the bindings, beta and dev envs    |

## How it reaches its data

- **Weather:** the weather backend Workers, through service bindings.
  `WEATHER_API` → `mukoko-weather-api`, which fronts forecast, air quality,
  aviation, places and Shamwari Weather itself.
- **Everything else:** the Nyuchi internal API (`NYUCHI_API_URL`,
  api.nyuchi.com), called directly server to server with this app's key
  pair, as super-app-web does.
- **Never** api.mukoko.com: that is for external consumers.
- **AI:** only through the backend. The Worker holds no AI binding, AI
  Gateway URL or AI token; Shamwari runs in the backend on the `shamwari`
  AI Gateway. The guards and `worker/tests/no_direct_ai.rs` enforce this.
- **No database.** The guards fail the build on any database binding.

## Commands

Run them in `edge/`:

```sh
pnpm install           # pnpm 9 (packageManager), like the root app
npm run build          # astro build, then worker-build
cargo test --workspace # the Rust unit tests
npm test               # cargo test, the build, the guards, the e2e suite
npm run check          # astro check + vp check
npm run dev            # build, then wrangler dev --env dev
```

## Routes (P0)

| Route                        | What it does                                                     |
| ---------------------------- | ---------------------------------------------------------------- |
| `/`                          | the dashboard shell (signed-out first paint, signed-in greeting) |
| `/wall`                      | wall mode, with the island script                                |
| `/health`                    | status, version, whether auth, the key pair and bindings are set |
| `/sign-in`, `/auth/callback` | WorkOS AuthKit, as super-app-web                                 |
| `/sign-out`                  | POST from this origin only                                       |
| `/api/status`                | BFF stub: the weather backend's health through `WEATHER_API`     |

Every BFF call has a 5 s timeout and a fallback: a route answers
`"status": "degraded"`, never a 5xx, when a backend fails or is slow.

## Deploying

Deploys are manual only: the `edge deploy` workflow, started from the
Actions tab, with `beta` or `production`. It uses the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. The Worker's own
secrets (`WORKOS_API_KEY`, `SESSION_SECRET`, `NYUCHI_API_CLIENT_ID`,
`NYUCHI_API_CLIENT_SECRET`) are set with `wrangler secret put`, never in
git. Production has no custom domain until cutover.
