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

| Path                      | What it is                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------- |
| `src/`                    | Astro: `pages/404.astro`, the shells in `pages/tpl/`, the layout, the styles          |
| `src/components/widgets/` | the dashboard's widgets (weather, forecast, air quality, news, markets), on @bundu/ui |
| `src/components/mzizi/`   | local components the Mzizi registry lacks, by node, to upstream (see its README)      |
| `src/layouts/`            | `Shell` (`/`, 404), `App` (the @bundu/ui app shell), `Wall` (the signage frame)       |
| `src/scripts/`            | one island per page (H1): `dashboard.ts`, `signage.ts`; shared code in `lib/`         |
| `crates/core/`            | plain Rust: the route table, the BFF, the widgets' shaping, local time; native        |
| `crates/shell/`           | fills the shells' `{{placeholders}}`, HTML-escaped (copied from super-app-web)        |
| `worker/`                 | the workers-rs Worker: WorkOS sign-in, the session, the shells, the BFF               |
| `scripts/`                | `build-worker.sh` (worker-build) and `check-guards.mjs` (the guards)                  |
| `tests/e2e.test.ts`       | the Worker under `wrangler dev`, with stand-in backends and a local Secrets Store     |
| `tests/stub-weather-api`  | a stand-in `mukoko-weather-api` (never deployed)                                      |
| `tests/stub-nyuchi-api`   | a stand-in Nyuchi API (never deployed)                                                |
| `wrangler.jsonc`          | the Worker: ASSETS with `run_worker_first`, the bindings, beta and dev envs           |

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

## Routes

| Route                        | What it does                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `/`                          | the front door: the welcome signed out; the way to the dashboard signed in   |
| `/signage`                   | the wall, for a TV or a tablet (signed in or not); see "The wall" below      |
| `/wall`                      | 301 to `/signage` (P1's path)                                                |
| `/dashboard`                 | the app shell's overview: weather, news, markets; a sign-in state signed out |
| `/dashboard/portfolio`       | the portfolio's honest "moving to the new platform" state (it needs G6)      |
| `/health`                    | status, version, whether auth, the key pair and bindings are set             |
| `/sign-in`, `/auth/callback` | WorkOS AuthKit, as super-app-web                                             |
| `/sign-out`                  | POST from this origin only                                                   |
| `/api/status`                | the weather backend's health through `WEATHER_API`                           |

The BFF's widget routes (P1). Each takes an optional `?lat=&lon=`; without
it the location is the request's own (`request.cf`), else Harare.

| Route                      | Backend                                                                            | Browser cache |
| -------------------------- | ---------------------------------------------------------------------------------- | ------------- |
| `/api/weather/current`     | `WEATHER_API` → `GET /v1/weather`                                                  | 5 min         |
| `/api/weather/forecast`    | `WEATHER_API` → `GET /v1/forecast?days=6`                                          | 15 min        |
| `/api/weather/air-quality` | `WEATHER_API` → `GET /v1/air-quality`                                              | 30 min        |
| `/api/news`                | Nyuchi API `GET /v1/news/articles` (as the person when signed in)                  | 10 min        |
| `/api/location`            | none (`request.cf`, else Harare); with `?lat=&lon=`, `WEATHER_API` → `GET /v1/geo` | 10 min        |
| `/api/places/search?q=`    | `WEATHER_API` → `GET /v1/search`                                                   | 1 h           |
| `/api/markets/quotes`      | Nyuchi API `GET /v1/markets/quotes` (G5; `?symbols=&currency=&country=`)           | 5 min         |
| `/api/markets/rates`       | Nyuchi API `GET /v1/markets/fx?base=USD` (G5: SGD, CNY, ZWG, gold, silver)         | 15 min        |

Each answers small, display-ready JSON: `{status, widget, location, time,
data}`. Every time is already on the location's clock: the payload's
`utc_offset_seconds` when it has one, else the request's own time zone (for
the request's own location), else the longitude's offset, labelled
approximate. Every backend call has a 5 s timeout and a fallback: a route
answers `"status": "degraded"` (200, `no-store`), never a 5xx, when its
backend fails, is slow or answers nonsense, and the wall keeps showing its
last good answer from the browser's storage. Good answers are `private`, so
no shared cache serves one location's weather to another.

The market routes read the contract proposed for the Nyuchi API's market
data (api-gateway#284, G5), documented in `crates/core/src/markets.rs`.
Until it exists they answer `degraded` and the screens say prices are not
available yet. No provider (Yahoo, Polygon, Frankfurter) is called from
this app, and the guards fail the build on a provider host.

## The wall (`/signage`)

- **Where it is:** a place chosen in settings (kept in the browser); else
  the browser's geolocation when it may ask, named through `/api/location`;
  meanwhile, and when it may not, the request's own location; else Harare,
  shown but never kept.
- **What it shows:** the clock and date (12 or 24 hours; the time sizes to
  its column, so it always fits), the weather and five days, three to five
  headlines rotating Zimbabwe, the United States and Singapore with the
  region's name, a place held for the calendar and photos, and the markets
  ticker (stocks in the household's currency, rates, gold and silver).
- **Keys:** S opens the settings (clock, place search, currency, what
  shows, full screen), F toggles full screen, Escape closes. A touch screen
  has a settings button in the corner.
- **On the wall:** the screen is kept awake, the pointer hides when idle,
  and each part keeps its last good answer when the network goes.
- **Reading distance:** the root type size follows the screen's shorter
  side (`--wall-scale`), so one layout reads at 3 m on 1080p, 4K and a
  portrait tablet. The layout checks in `tests/e2e.test.ts` measure it.

## Deploying

Deploys are manual only: the `edge deploy` workflow, started from the
Actions tab, with `beta` or `production`. It uses the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets. Production has no
custom domain until cutover.

The Worker's own secrets come from the account's Cloudflare **Secrets
Store**, through `secrets_store_secrets` bindings, never per-Worker secrets
and never git:

| Binding                    | Secret in the store                    |
| -------------------------- | -------------------------------------- |
| `WORKOS_API_KEY`           | `MUKOKO_HOME_WORKOS_API_KEY`           |
| `SESSION_SECRET`           | `MUKOKO_HOME_SESSION_SECRET`           |
| `NYUCHI_API_CLIENT_ID`     | `MUKOKO_HOME_NYUCHI_API_CLIENT_ID`     |
| `NYUCHI_API_CLIENT_SECRET` | `MUKOKO_HOME_NYUCHI_API_CLIENT_SECRET` |

The owner creates each one in the store (Dashboard → Secrets Store, or
`wrangler secrets-store secret create <store-id> --name <name> --scopes
workers --remote`, which prompts for the value). `npm run dev` and the e2e
suite read a local store instead (`--persist-to`).
