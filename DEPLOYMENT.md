# Deployment

Mukoko Home runs on **Vercel** only. The self-hosted Proxmox path (Jenkins,
PM2, systemd, nginx, the Proxmox MongoDB) was retired on 2026-10-07 and its
files have been removed.

## Vercel

- Auto-deploys from GitHub on push to `main`; previews for pull requests.
- `vercel.json`: `framework: nextjs`, `pnpm install` and `pnpm build`, a
  `@vercel/python` runtime for `api/*.py`, and the price cron jobs.
- Domain: `home.mukoko.com`.

## Environment

No environment values are required to build or run the app (only the price
cron needs `CRON_SECRET`).
`.env.example` lists the optional names. Set any you need in the Vercel
dashboard (Production / Preview / Development scopes); keep secrets in
1Password, never in the repository.

## Cron

The cron jobs in `vercel.json` call `/api/cron/prices`, authenticated with
`Authorization: Bearer <CRON_SECRET>`. `CRON_SECRET` is required: without it
the cron (and `/api/prices/fetch`) returns 401. The cron also skips, with a log
line, when Supabase is not configured.

## Rebuild

This codebase is legacy and is being rebuilt
([#24](https://github.com/mukoko-dev/mukoko-home/issues/24)).
