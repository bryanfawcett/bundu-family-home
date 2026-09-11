# Mukoko Home

> A smart home interface and digital wall for families — photos, calendar,
> weather, news and a stock portfolio on any TV, with an AI assistant that
> reads your email and acts on your behalf.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?style=flat-square&logo=supabase&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

**Live:** [home.mukoko.com](https://home.mukoko.com) | **Deploy target:** Vercel
| **Dev port:** 3073

---

## What it is

Mukoko Home turns a television or a spare display into a family hub. It runs
three things that share one account and one screen:

**The digital wall** (`/signage`) is the product. A display pairs to an account
with a six-digit code and then shows a rotating Google Photos slideshow with
calendar events and tasks over it, plus weather, forecast, air quality and
pollen, multi-region news headlines, exchange rates, a stock ticker and a
portfolio summary. It is built to be left running, unattended, on a wall.

**Shamwari** is the agentic assistant, built on the Claude Agent SDK and served
from `/api/ai/shamwari` as a Server-Sent Event stream. It is meant for
interactive agentic work — research, processing email, managing tasks — not
one-shot completions. There is also a plain chat endpoint and a
recommendations endpoint for the portfolio.

**The portfolio manager** (`/dashboard`) tracks holdings against live prices,
records BUY / SELL / DIV / SPLIT transactions, scores sector allocation and
diversification, draws performance charts with SMA and RSI, and asks Claude for
recommendations. Prices refresh on Vercel cron jobs rather than on page load.

The repository slug, the package name and the README title have disagreed with
each other for a while. The product is **Mukoko Home**; `package.json` still
says `bundu-family`, and the `*.bundu.family` domains, the
`bundu-portfolio.service` unit and the nginx config are the previous name.
`lib/data/site.ts` is the authority.

---

## Architecture

| Concern        | Choice                                                               |
| -------------- | -------------------------------------------------------------------- |
| Framework      | Next.js 16.1 App Router, React 19.2, TypeScript strict               |
| Styling        | Tailwind CSS 4 design tokens, shadcn/ui primitives (stone base)      |
| Client state   | Zustand, persisted                                                   |
| Server state   | TanStack Query                                                       |
| Relational     | Supabase / PostgreSQL — identity, wallet, transactions, prices       |
| Document store | Apache CouchDB via `nano` — devices, Google tokens, signage settings |
| Auth           | Stytch B2B — magic links and SSO                                     |
| AI             | Anthropic Claude, plus the Claude Agent SDK for Shamwari             |
| Charts         | Recharts 3                                                           |
| Testing        | Jest 30 (jsdom and node) — 7 suites, 72 tests                        |

Financial data goes through Supabase because it needs ACID guarantees;
device and signage state goes to CouchDB because it needs to work
local-first and sync later. MongoDB was the original store and has been
removed — there is no `mongoose` or `mongodb` dependency left, and `lib/db/`
holds only `couchdb.ts` and `supabase.ts`. Some documentation and
`.env.example` still carry `MONGODB_URI` as a legacy entry.

### Layout

```text
app/
  api/              29 routes: signage (15), Google auth (4), AI (3),
                    portfolio (transactions, prices), user, cron
  dashboard/        Portfolio (protected)
  signage/          The digital wall
  setup/[code]/     Device pairing
  admin/ settings/  Protected
  help/ support/ privacy/ login/ authenticate/
components/
  signage/          Dashboard, widgets, pairing, onboarding, slideshow
  portfolio/        AI advisor, growth recommendations, stock detail
  charts/ layout/ ui/
lib/
  db/               couchdb.ts, supabase.ts
  api/ auth/ config/ data/ hooks/ services/ stores/ types/ utils/
api/                Vercel Python functions
deployment/         Legacy Proxmox path — PM2, nginx, systemd
```

---

## Getting started

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Then open <http://localhost:3073>.

`.env.local` needs, at minimum, Supabase credentials
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`) and Stytch credentials
(`NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN`, `STYTCH_PROJECT_ID`, `STYTCH_SECRET`).
Google OAuth, CouchDB, weather and Anthropic keys unlock the corresponding
features. `.env.example` is the full list.

## Commands

| Command              | Description                    |
| -------------------- | ------------------------------ |
| `pnpm dev`           | Dev server on port 3073        |
| `pnpm build`         | Production build               |
| `pnpm start`         | Production server on port 3073 |
| `pnpm lint`          | ESLint                         |
| `pnpm test`          | Jest                           |
| `pnpm test:coverage` | Jest with coverage             |
| `pnpm db:seed`       | Seed transactions from `data/` |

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

`deployment/` still holds the previous self-hosted path — `deploy.sh`, a PM2
ecosystem file, an nginx site and a systemd unit for a Proxmox box behind a
Cloudflare Tunnel. It is kept for reference; Vercel is where the site runs.

## CI

| Workflow                 | Trigger               | What it does                                                                    |
| ------------------------ | --------------------- | ------------------------------------------------------------------------------- |
| `ci.yml`                 | Push and PR to `main` | Lint and test on Node 20 / pnpm 9                                               |
| `lint.yml`               | Push and PR           | The org lint gate — actionlint, JSON validity, prettier, markdownlint, yamllint |
| `claude-code-review.yml` | PR opened or updated  | Automated review                                                                |
| `claude.yml`             | `@claude` mention     | On-demand agent                                                                 |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines, and
[SECURITY.md](SECURITY.md) for the security policy and how to report a
vulnerability.

## Licence

Licensed under the [MIT Licence](LICENSE). © 2026 Bryan Fawcett.

Built by [Nyuchi Africa](https://nyuchi.com).
