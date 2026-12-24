# Mukoko Home

> A smart home interface and digital wall for families — clock, weather,
> and news on any TV.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=flat-square)](LICENSE)

**Home:** [home.bundu.family](https://home.bundu.family) | **Runs on:** a
Cloudflare Worker
| **Dev port:** 3073

---

## What it is

Mukoko Home turns a television or a spare display into a family hub. This
codebase is legacy and is being rebuilt
([#24](https://github.com/mukoko-dev/mukoko-home/issues/24)). The
retired Stytch, Google OAuth (Photos, Calendar, Tasks) and OpenWeatherMap
integrations have been removed. The portfolio, device pairing and AI features
needed the old sign-in, so `/dashboard`, `/settings` and `/setup` show a
"being rebuilt" page; AI returns via Shamwari in the rebuild.

**The digital wall** (`/signage`) is the product. It shows the clock, weather
(from weather.mukoko.com), and multi-region news headlines. Share prices and
exchange rates have their own page, `/stocks`, opened from settings. Settings live in the display's browser storage. It is built to
be left running, unattended, on a wall.

**Family messages** (`/family`) is a live chat and a message board. People write
on a phone or tablet, where the page installs to the home screen; the TV shows
the messages. A family is a private circle in Mukoko, and the chat is its campfire,
reached through the servers API (`lib/family/campfire.ts`).
`worker/family-room.ts` tells each family's screens when something changed. A parent can remove any message or turn writing
off for someone.
**Family calls** (`/calls`) are live video calls. Each person joins with the camera
of a phone, tablet or computer, and the TV (`/calls/tv`) shows everyone in a grid,
without sound so that it causes no echo. Cloudflare Realtime carries the pictures;
each family has its own room (`worker/call-room.ts`), and nothing is recorded.

**Signing in** comes first. A new device shows a code and a QR code; you approve
it on your phone and the device opens. Accounts live in WorkOS, and each family
is one WorkOS organization. `proxy.ts` lets a device in only when its verified
token was issued to this app and names an organization listed in
`FAMILY_ORGANIZATION_IDS`. Until `WORKOS_CLIENT_ID` and that list are set, the
app stays closed.

Stock price history comes from `/api/cron/prices`, which nothing calls on a
schedule: it needs CouchDB, and this app has none.

The repository slug, the package name and the README title have disagreed with
each other for a while. The product is **Mukoko Home**; `package.json` still
says `bundu-family`, and the `*.bundu.family` domains are the previous name.
`lib/data/site.ts` is the authority.

---

## Architecture

| Concern        | Choice                                                          |
| -------------- | --------------------------------------------------------------- |
| Framework      | Next.js 16 App Router, React 19, TypeScript strict              |
| Hosting        | Cloudflare Worker, built with vinext                            |
| Styling        | Tailwind CSS 4 design tokens, shadcn/ui primitives (stone base) |
| Client state   | Zustand, persisted                                              |
| Server state   | TanStack Query                                                  |
| Relational     | Supabase / PostgreSQL (retiring) — stock price history          |
| Document store | Apache CouchDB via `nano` — stock metadata                      |
| Auth           | WorkOS device sign-in, one organization per family              |
| AI             | None until the rebuild (Shamwari)                               |
| Testing        | Jest 30 (jsdom and node)                                        |

MongoDB was the original store and has been
removed — there is no `mongoose` or `mongodb` dependency left, and `lib/db/`
holds only `couchdb.ts` and `supabase.ts`. Some documentation and
`.env.example` still carry `MONGODB_URI` as a legacy entry.

### Layout

```text
app/
  api/              signage (stocks, rates, news, location), family, prices, cron
  signage/          The digital wall
  calls/            Video calls, and the TV's view of them
  family/           Chat and message board
  dashboard/ settings/ setup/  "Being rebuilt" pages
  help/ support/ privacy/
components/
  signage/          Dashboard, widgets, settings
  layout/ ui/
lib/
  db/               couchdb.ts, supabase.ts
  api/ config/ data/ hooks/ services/ stores/ types/ utils/
worker/             The Worker's entry, family rooms and call rooms
cloudflare.config.ts  The Worker: name, address, settings it needs
```

---

## Getting started

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Then open <http://localhost:3073>.

No environment values are required: the app builds and runs with none set.
CouchDB, Supabase and the other optional keys unlock the corresponding
features; `CRON_SECRET` is required for the price cron (it returns 401
without it). `.env.example` lists the names.

## Commands

| Command              | Description                   |
| -------------------- | ----------------------------- |
| `pnpm dev`           | Dev server on port 3073       |
| `pnpm build`         | Production build              |
| `pnpm start`         | The built Worker on port 3073 |
| `pnpm lint`          | ESLint                        |
| `pnpm test`          | Jest                          |
| `pnpm test:coverage` | Jest with coverage            |

## Deployment

The app runs on a Cloudflare Worker, and Cloudflare deploys every push to `main`.
See [DEPLOYMENT.md](DEPLOYMENT.md).

## CI

| Workflow | Trigger               | What it does                      |
| -------- | --------------------- | --------------------------------- |
| `ci.yml` | Push and PR to `main` | Lint and test on Node 24 / pnpm 9 |

The org lint gate (actionlint, JSON validity, prettier, markdownlint,
yamllint) is not a workflow in this repo: the org ruleset runs it on every PR.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines, and
[SECURITY.md](SECURITY.md) for the security policy and how to report a
vulnerability.

## Licence

Licensed under the [Apache License 2.0](LICENSE). © 2026 Bryan Fawcett.

Built by [Nyuchi Africa](https://nyuchi.com).
