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

All are secrets on the Worker (Settings, Variables and Secrets). A deploy fails
until they are set, and the app stays closed without the first two.

| Name                       | What it is                                                           |
| -------------------------- | -------------------------------------------------------------------- |
| `WORKOS_CLIENT_ID`         | The app's client ID in WorkOS                                        |
| `FAMILY_ORGANIZATION_IDS`  | The WorkOS organizations of the families let in, separated by commas |
| `SERVERS_API_KEY`          | This app's own key for the servers API                               |
| `REALTIME_APP_ID`          | Cloudflare Realtime SFU app that carries video calls                 |
| `REALTIME_APP_SECRET`      | That app's secret                                                    |
| `REALTIME_TURN_KEY_ID`     | Cloudflare TURN key, for networks that block direct video            |
| `REALTIME_TURN_KEY_SECRET` | That key's secret                                                    |

`.env.example` lists the optional ones. To add one, declare it under `env` in
`cloudflare.config.ts` as well as setting it: a Worker sees only what is declared.

## Family messages

A family is a private, invite-only circle in Mukoko. The chat is that circle's
campfire, and the message board is what people post to the circle. The app reads
and writes both through the servers API, over the `SERVERS_API` service binding,
with its own key and the person's own sign-in. The API has to accept this app's
sign-ins, and the key needs the scopes `circles-read`, `circles-write` and
`campfire`.

To start a family, someone with the Guardian role in its WorkOS organization opens
`/family` and gives their name. That makes the circle, with them as its owner. To
add a person, add them to the WorkOS organization. They open `/family` and give
their name, and a parent chooses Let in under People. Until then they see nothing.
Everyone needs a Mukoko profile for the account they sign in with.

Everyone with the Guardian role is a parent. The first parent's screens let the
others in and make them admins of the circle by themselves, the next time one is
open. Taking the role away in WorkOS does not undo that.

Each family also has a Durable Object (`FamilyRoom`), named after its WorkOS
organization. It tells the family's screens when something changed, and keeps the
circle's id, the name each person chose, who is waiting to be let in and whose
writing is turned off. It keeps no messages.

## Family calls

Create a Realtime SFU app and a TURN key in the Cloudflare dashboard, under
Realtime, and set the four `REALTIME_` secrets before the first deploy that has
calls. Use a separate app for testing. Cloudflare charges for the video it sends
out once a month's free allowance is used, so an app's usage page shows the cost
of calls.

Each family has its own `CallRoom`, named after its WorkOS organization, which
knows who is on the call and forgets them when they leave. A call stops after
four hours, in case someone leaves a device on.

## Scheduled price updates

`/api/cron/prices` still works, but nothing calls it on a schedule. It stores
prices for a list of shares kept in CouchDB, which this app has not been given.
The share prices on the display come straight from the source and don't use it.
