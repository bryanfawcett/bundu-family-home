# Google TV app

A small Expo app that opens the family home on Google TV and Android TV. It shows
`home.bundu.family` and nothing else, so what the family sees changes with the
website, not with an app update.

| What                                      | Where                 |
| ----------------------------------------- | --------------------- |
| The one screen, Back, and the retry page  | `src/app.tsx`         |
| Which address and messages the app trusts | `src/home.ts`         |
| Name, package name, icon and banner       | `app.json`, `assets/` |
| Builds and Play Store track               | `eas.json`            |

The website tells the app when settings are open, so Back closes them first, and
whether to keep the TV awake (`lib/signage/tv-app.ts`). The TV sleeps as usual
unless someone turns on "Keep the screen on" in settings.

## Working on it

```bash
cd tv
pnpm install
pnpm test
pnpm typecheck
pnpm prebuild   # writes android/, which is not kept in git
```

## Releasing

Run the Expo workflow `.eas/workflows/submit-android.yml`. It builds the app from
GitHub with the `production` profile, then sends it to the internal testing track in
Play Console. Nothing runs it automatically. The Play Store key and the signing key
stay in Expo.
