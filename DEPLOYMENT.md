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
with the person's own sign-in. The binding says which app is asking, so the app
holds no key. The API has to know this app by name, `bundu-family-home`, and
accept its sign-ins.

WorkOS decides who is in a family. The API gives each WorkOS organization one
family entity in Mukoko, and that entity owns the circle. Everyone in the
organization can take their place by giving their name at `/family`, and nobody
else can. Someone with the Guardian role goes first, because that starts the circle.
Everyone needs a Mukoko profile for the account they sign in with.

Everyone with the Guardian role is a parent. A changed role, or leaving the
organization, is noticed within about five minutes of using the app.

Each family also has a Durable Object (`FamilyRoom`), named after its WorkOS
organization. It tells the family's screens when something changed, and keeps the
circle's id, the name each person chose and whose writing is turned off. It keeps
no messages.

## Family calls

Create a Realtime SFU app and a TURN key in the Cloudflare dashboard, under
Realtime, and set the four `REALTIME_` secrets before the first deploy that has
calls. Use a separate app for testing. Cloudflare charges for the video it sends
out once a month's free allowance is used, so an app's usage page shows the cost
of calls.

Each family has its own `CallRoom`, named after its WorkOS organization, which
knows who is on the call and forgets them when they leave. A call stops after
four hours, in case someone leaves a device on.

## App installation

The app's Google Play link is the closed-track opt-in at
`https://play.google.com/apps/testing/family.bundu.home`, defined in
`lib/data/install.ts`. The person's Google Play email must be on the closed
tester list, and they must choose Become a tester with that same account before
installing. Phones, tablets and Google TV use this same link. The internal track
remains available in Play Console for quick checks; it is not the in-app link.
