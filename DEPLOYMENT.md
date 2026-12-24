# Deployment

The whole app runs on one **Cloudflare Worker**, `bundu-family-home`, at
`home.bundu.family`. [vinext](https://vinext.dev) builds the Next.js code for it.
`cloudflare.config.ts` describes the Worker.

## Deploying

Cloudflare (Workers Builds) deploys every push to `main`. Its settings are:

| Setting        | Value             |
| -------------- | ----------------- |
| Build command  | None              |
| Deploy command | `pnpm run deploy` |

`pnpm run deploy` builds the app itself, so a build command would only build it
twice. The first deploy also creates the storage that keeps news, exchange rates
and share prices for a few minutes.

## Settings

Both are secrets on the Worker (Settings, Variables and Secrets). A deploy fails
until they are set, and the app stays closed without them.

| Name                      | What it is                                                       |
| ------------------------- | ---------------------------------------------------------------- |
| `WORKOS_CLIENT_ID`        | The app's client ID in WorkOS                                    |
| `FAMILY_ORGANIZATION_IDS` | WorkOS organizations of the families let in, separated by commas |

`.env.example` lists the optional ones. To add one, declare it under `env` in
`cloudflare.config.ts` as well as setting it: a Worker sees only what is declared.

## Family messages

Each family's chat and message board live in their own Durable Object
(`FamilyRoom`), named after the family's WorkOS organization. The first deploy
creates it, and nothing has to be set. Cloudflare can restore a room to any point
in the last 30 days.

Someone is treated as a parent when their role in the WorkOS organization is
`guardian`. A role change applies the next time their sign-in renews.

## Scheduled price updates

`/api/cron/prices` still works, but nothing calls it on a schedule. It stores
prices for a list of shares kept in CouchDB, which this app has not been given.
The share prices on the display come straight from the source and don't use it.
