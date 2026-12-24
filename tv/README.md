# TV apps

One Expo project with two apps.

- **Google TV and Android TV.** It shows `home.bundu.family` and nothing else, so what
  the family sees changes with the website, not with an app update.
- **Apple TV.** Apple TV has no web view, so this app draws its own screens and gets
  its data from the website's API. A change to the display needs making here too, and
  an app update. It has no family calls, quests, share prices or exchange rates.

## Google TV and Android TV

| What                                      | Where                 |
| ----------------------------------------- | --------------------- |
| The one screen, Back, and the retry page  | `src/app.tsx`         |
| Which address and messages the app trusts | `src/home.ts`         |
| Name, package name, icon and banner       | `app.json`, `assets/` |
| Builds and Play Store track               | `eas.json`            |

The website tells the app when settings are open, so Back closes them first, and
whether to keep the TV awake (`lib/signage/tv-app.ts`). The TV sleeps as usual
unless someone turns on "Keep the screen on" in settings.

`modules/screen-saver` adds the family home to the TV's own screen saver list. Google
TV hides that list, so there the website's own screen saver is the one people see.

## Apple TV

| What                                   | Where                |
| -------------------------------------- | -------------------- |
| Signing in, and moving between screens | `src/app.ios.tsx`    |
| The screens                            | `src/apple/`         |
| Icon and top shelf pictures            | `assets/apple-tv/`   |
| Opening picture, on Google TV too      | `assets/opening.png` |
| Theme pictures, shared with the site   | `../public/themes/`  |

Apple has no way for an app to replace the Apple TV screen saver, so ours runs while
the app is open.

## Working on it

```bash
cd tv
pnpm install
pnpm test
pnpm typecheck
pnpm prebuild   # writes android/ and ios/, which are not kept in git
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

Two more profiles build the Apple TV app for the simulator:

- `preview` opens the real family home.
- `sample` has made-up data, so every screen can be tried without a family's account.
  The workflow `.eas/workflows/tour-apple-tv.yml` uses the newest one with the remote
  alone, and saves a picture of every screen.
