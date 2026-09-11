# Bundu Family

A Next.js 16 platform combining **stock portfolio management** with **digital signage** for families and investors.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss)
![MongoDB](https://img.shields.io/badge/MongoDB-8-green?logo=mongodb)
![Tests](https://img.shields.io/badge/Tests-72_passing-success)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Features

### Portfolio Manager (`/dashboard`)

- Real-time stock prices via Yahoo Finance
- Transaction tracking (BUY, SELL, DIV, SPLIT)
- Sector allocation and diversification scoring
- AI-powered recommendations via Claude
- Performance charts and technical indicators (SMA, RSI)
- Historical price data cached in MongoDB

### Digital Signage (`/signage`)

- Google Photos slideshow
- Calendar events and tasks (Google Calendar/Tasks)
- Weather, forecast, air quality, and pollen data
- Multi-region news headlines
- Stock ticker and exchange rates
- Portfolio summary widget
- Multi-device pairing via 6-digit codes

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 9+
- MongoDB (local or Atlas)

### Installation

```bash
# Install dependencies
pnpm install

# Configure environment
cp .env.example .env.local
# Edit .env.local with your MongoDB URI and API keys

# Start development server
pnpm dev
```

Open [http://localhost:3073](http://localhost:3073)

### Required Environment Variables

```bash
MONGODB_URI=mongodb://localhost:27017/bundu-portfolio
NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN=
STYTCH_PROJECT_ID=
STYTCH_SECRET=
```

See `.env.example` for the full list including Google OAuth, weather API, and optional keys.

## Commands

```bash
pnpm dev              # Development server (port 3073)
pnpm build            # Production build
pnpm start            # Production server
pnpm lint             # ESLint
pnpm test             # Jest tests (72 tests)
pnpm test:coverage    # Coverage report
pnpm price-fetcher    # Background stock price updater
```

## Architecture

```
Layer 0: Design Tokens    -> app/globals.css (@theme)
Layer 1: Data Layer        -> lib/data/ (schema.org typed content)
Layer 2: API Types         -> lib/types/api.ts (OpenAPI-style schemas)
Layer 3: UI Primitives     -> components/ui/ (shadcn/ui)
Layer 4: Layout Components -> components/layout/ (PageShell, Section, HeroSection, StickyHeader)
Layer 5: Pages             -> app/**/page.tsx (thin compositions)
```

### Tech Stack

| Technology           | Purpose                           |
| -------------------- | --------------------------------- |
| Next.js 16           | App Router, React 19              |
| TypeScript           | Strict mode                       |
| Tailwind CSS 4       | Design tokens, semantic styling   |
| shadcn/ui            | UI component primitives           |
| Zustand              | Client-side state (persisted)     |
| React Query          | Server state, caching             |
| MongoDB / Mongoose 8 | Data persistence                  |
| Stytch B2B           | Authentication (magic links, SSO) |
| Anthropic Claude     | AI recommendations and chat       |
| Recharts 3           | Data visualization                |
| Jest 30              | Testing (jsdom + node)            |

### Directory Structure

```
app/                    # Next.js App Router
  api/                  # API routes (transactions, prices, signage, auth, ai)
  dashboard/            # Portfolio dashboard (protected)
  signage/              # Signage display
  help/                 # Help center pages
  admin/                # Admin panel (protected)
components/
  layout/               # PageShell, Header, Footer, StickyHeader, HeroSection, Section
  portfolio/            # Holdings, stock details, AI advisor
  signage/              # Dashboard, widgets, settings, pairing
  ui/                   # shadcn/ui primitives
lib/
  data/                 # Schema.org data layer (site.ts, navigation.ts, content.ts)
  types/                # API types (OpenAPI-style envelopes)
  api/                  # API clients (stocks, AI, with-api-handler)
  auth/                 # Stytch auth helpers
  config/               # Constants, environment validation
  db/                   # MongoDB models and connection
  hooks/                # React hooks (signage data, fullscreen, geolocation)
  stores/               # Zustand stores (portfolio, signage)
  utils/                # Logger, portfolio calculator, utilities
__tests__/              # Test files (mirrors source structure)
deployment/             # deploy.sh, PM2 config, nginx, systemd
```

## Testing

```bash
pnpm test                                              # All tests
pnpm test -- --testPathPattern="portfolio-calculator"   # Single file
pnpm test -- -t "diversification"                       # By name
pnpm test:coverage                                      # Coverage
```

72 tests across 7 suites covering:

- Portfolio calculations (holdings, metrics, sectors, diversification)
- Zustand stores (portfolio, signage)
- Error boundaries (component-level, global)
- API handler wrapper
- Signage dashboard rendering

## Deployment

Production deployment targets a Proxmox server:

```bash
./deployment/deploy.sh              # Build + deploy via SSH
./deployment/deploy.sh --skip-build # Deploy without rebuild
```

Uses PM2 (`deployment/ecosystem.config.js`) or systemd for process management, nginx for reverse proxy.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup and guidelines.

## Security

See [SECURITY.md](SECURITY.md) for our security policy and how to report vulnerabilities.

## License

[MIT](LICENSE) - Built by [Nyuchi Africa](https://nyuchi.africa)
