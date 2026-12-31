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
until they are set, and the app stays closed without `WORKOS_CLIENT_ID`.

| Name                       | What it is                                                           |
| -------------------------- | -------------------------------------------------------------------- |
| `WORKOS_CLIENT_ID`         | The app's client ID in WorkOS                                        |
| `PLAY_TEST_URL`            | The link that invited testers install the Android app from           |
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

## Selecting a family

Browser, phone and tablet sign-in use hosted WorkOS AuthKit; TV device approval
also signs in through the hosted browser flow. AuthKit handles organization
selection, including authentication methods other than SSO. No organization is
forced by this app's authorization request. The app accepts only a verified
token issued for its own client ID with a nonempty organization claim, and never
tries other organizations with the refresh token. A token without an organization
cannot open family data. New families do not need a deployment setting.

See WorkOS's [authentication errors reference](https://workos.com/docs/reference/authkit/authentication-errors)
for hosted handling of organization selection, [session claims](https://workos.com/docs/authkit/sessions)
for the selected organization and membership role, and [device flow](https://workos.com/docs/authkit/cli-auth)
for hosted device approval. Family rooms, calls and themes remain scoped to the
organization in the verified token. Tests verify the app's handling of provider
responses; a live multi-organization sign-in and TV approval remain release
checks, not something the local tests establish.
