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

| Name                       | What it is                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `WORKOS_CLIENT_ID`         | The app's client ID in WorkOS                                                                                   |
| `FAMILY_ORGANIZATION_IDS`  | The families let in, separated by commas, each as `org_...:<circle id>`: its WorkOS organization and its circle |
| `SERVERS_API_KEY`          | This app's own key for the servers API                                                                          |
| `REALTIME_APP_ID`          | Cloudflare Realtime SFU app that carries video calls                                                            |
| `REALTIME_APP_SECRET`      | That app's secret                                                                                               |
| `REALTIME_TURN_KEY_ID`     | Cloudflare TURN key, for networks that block direct video                                                       |
| `REALTIME_TURN_KEY_SECRET` | That key's secret                                                                                               |

A family listed without a circle can use the display but has no chat or board.

`.env.example` lists the optional ones. To add one, declare it under `env` in
`cloudflare.config.ts` as well as setting it: a Worker sees only what is declared.

## Family messages

A family is a private, invite-only circle in Mukoko. The chat is that circle's
campfire, and the message board is what people post to the circle. The app reads
and writes both through the servers API, over the `SERVERS_API` service binding,
with its own key and the person's own sign-in. The API has to accept this app's
sign-ins, and the key needs the scopes `circles-read`, `circles-write` and
`campfire`.

Who is in the family comes from the circle, not from WorkOS, so a new person needs
an invitation to both. They see nothing until they open `/family`, say what the
family calls them and accept. The circle's owner, admins and moderators are the
parents.

Each family also has a Durable Object (`FamilyRoom`), named after its WorkOS
organization. It tells the family's screens when something changed, and keeps the
name each person chose and whose writing is turned off. It keeps no messages.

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
