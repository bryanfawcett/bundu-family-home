# Mukoko Home

> A smart home interface and digital wall for families — clock, weather,
> news, exchange rates and a stock ticker on any TV.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=flat-square)](LICENSE)

**Live:** [home.mukoko.com](https://home.mukoko.com) | **Deploy target:** Vercel
| **Dev port:** 3073

---

## What it is

Mukoko Home turns a television or a spare display into a family hub. This
codebase is legacy and is being rebuilt
([#24](https://github.com/mukoko-dev/mukoko-home/issues/24)); sign-in moves to
Mukoko (WorkOS) in the rebuild. Until then there is no sign-in here: the
retired Stytch, Google OAuth (Photos, Calendar, Tasks) and OpenWeatherMap
integrations have been removed. The portfolio, device pairing and AI features
needed a signed-in user, so `/dashboard`, `/settings` and `/setup` show a
"being rebuilt" page; AI returns via Shamwari in the rebuild.

**The digital wall** (`/signage`) is the product. It shows the clock, weather
(the weather.mukoko.com embed), multi-region news headlines, exchange rates and
a stock ticker. It needs no account or pairing: settings live in the display's
browser storage. It is built to be left running, unattended, on a wall.

Stock price history is kept fresh by Vercel cron jobs (`/api/cron/prices`).

The repository slug, the package name and the README title have disagreed with
each other for a while. The product is **Mukoko Home**; `package.json` still
says `bundu-family`, and the `*.bundu.family` domains are the previous name.
`lib/data/site.ts` is the authority.

---

## Architecture

| Concern        | Choice                                                          |
| -------------- | --------------------------------------------------------------- |
| Framework      | Next.js 16.1 App Router, React 19.2, TypeScript strict          |
| Styling        | Tailwind CSS 4 design tokens, shadcn/ui primitives (stone base) |
| Client state   | Zustand, persisted                                              |
| Server state   | TanStack Query                                                  |
| Relational     | Supabase / PostgreSQL (retiring) — stock price history          |
| Document store | Apache CouchDB via `nano` — stock metadata                      |
| Auth           | None until the rebuild (Mukoko / WorkOS, #24)                   |
| AI             | None until the rebuild (Shamwari)                               |
| Testing        | Jest 30 (jsdom and node) — 6 suites, 30 tests                   |

MongoDB was the original store and has been
removed — there is no `mongoose` or `mongodb` dependency left, and `lib/db/`
holds only `couchdb.ts` and `supabase.ts`. Some documentation and
`.env.example` still carry `MONGODB_URI` as a legacy entry.

### Layout

```text
app/
  api/              signage (stocks, rates, news, location), prices, cron
  signage/          The digital wall
  dashboard/ settings/ setup/  "Being rebuilt" pages
  help/ support/ privacy/
components/
  signage/          Dashboard, widgets, settings
  layout/ ui/
lib/
  db/               couchdb.ts, supabase.ts
  api/ config/ data/ hooks/ services/ stores/ types/ utils/
api/                Vercel Python functions
```

---

## Getting started

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Then open <http://localhost:3073>.

No environment values are required: the app builds and runs with none set.
CouchDB, Supabase and the other optional keys unlock the corresponding
features; `CRON_SECRET` is required for the price cron (it returns 401
without it). `.env.example` lists the names.

## Commands

| Command              | Description                    |
| -------------------- | ------------------------------ |
| `pnpm dev`           | Dev server on port 3073        |
| `pnpm build`         | Production build               |
| `pnpm start`         | Production server on port 3073 |
| `pnpm lint`          | ESLint                         |
| `pnpm test`          | Jest                           |
| `pnpm test:coverage` | Jest with coverage             |

## Deployment

Production is Vercel: `framework: nextjs`, pnpm install and build, a
`@vercel/python` runtime for `api/*.py`, and four cron jobs that keep prices
fresh.

| Schedule           | Path                              | What it does     |
| ------------------ | --------------------------------- | ---------------- |
| `*/5 9-16 * * 1-5` | `/api/cron/prices`                | Intraday refresh |
| `30 16 * * 1-5`    | `/api/cron/prices?type=eod`       | End of day       |
| `0 9 * * 1-5`      | `/api/cron/prices?type=premarket` | Pre-market       |
| `0 10 * * 0,6`     | `/api/cron/prices?type=weekend`   | Weekend catch-up |

## CI

| Workflow | Trigger               | What it does                      |
| -------- | --------------------- | --------------------------------- |
| `ci.yml` | Push and PR to `main` | Lint and test on Node 20 / pnpm 9 |

The org lint gate (actionlint, JSON validity, prettier, markdownlint,
yamllint) is not a workflow in this repo: the org ruleset runs it on every PR.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines, and
[SECURITY.md](SECURITY.md) for the security policy and how to report a
vulnerability.

## Licence

Licensed under the [Apache License 2.0](LICENSE). © 2026 Bryan Fawcett.

Built by [Nyuchi Africa](https://nyuchi.com).
