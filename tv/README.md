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

| What                                   | Where               |
| -------------------------------------- | ------------------- |
| Signing in, and moving between screens | `src/app.ios.tsx`   |
| The screens                            | `src/apple/`        |
| Icon and top shelf pictures            | `assets/apple-tv/`  |
| Theme pictures, shared with the site   | `../public/themes/` |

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

Run the Expo workflow `.eas/workflows/submit-android.yml`. It builds the app from
GitHub with the `production` profile, then sends it to the internal testing track in
Play Console. Nothing runs it automatically. The Play Store key and the signing key
stay in Expo.

There is no workflow for Apple TV yet. The `preview` profile builds it for the Apple
TV simulator. The `sample` profile does the same with made-up data, so every screen can
be tried without a family's account. The Expo workflow `.eas/workflows/tour-apple-tv.yml`
builds that one and saves a picture of every screen. Installing it on a real Apple TV needs an Apple Developer membership.
