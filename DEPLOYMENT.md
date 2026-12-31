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

## Public support form

`/support` submits directly to the owner-configured Formspree form. Formspree must
have Cloudflare Turnstile protection enabled with the secret matching the public
widget key used by the page. The widget must allow `home.bundu.family`. Formspree
verifies the token on the server; this app must not redeem it a second time.
No Turnstile secret or new email provider credential belongs in this repository.
The public endpoint and widget key are in `lib/data/support.ts`. Formspree's
successful-submission redirect can use `https://home.bundu.family/support/thanks`;
the AJAX form normally shows its confirmation without leaving `/support`.

An accepted response confirms Formspree received the submission, not that someone
has read it. Verification failures and network errors leave the message for retry.
