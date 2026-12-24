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

Merging a change to `tv/` releases it. GitHub tags the version `tv-v…`, and that tag
starts the Expo workflow `.eas/workflows/release.yml`, which builds the apps and sends
them to Google Play's internal testing track and to TestFlight.

- The pull request's title decides the version: `feat:` raises the middle number,
  anything else the last. A major is made by hand, by running **Release TV app** from
  the Actions tab with `bump: major`.
- Expo counts the build numbers. Leave `version` in `app.json` alone.
- The Expo project's GitHub base directory must be `tv`, or the tag starts nothing.

The store keys and signing keys stay in Expo.
