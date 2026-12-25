# The apps

One Expo project for TVs, phones and tablets, with one store listing on each store.

- **Phones and tablets.** `src/mobile/` draws its own screens for Android, iPhone and
  iPad: home, family, themes and profile. Wide screens get two columns. It shares
  the themes, the weather and the clock with Apple TV (`src/apple/`). Calls use
  the website's own call code (`../lib/calls/client.ts`) with the phone's camera and
  microphone. Sign-in safety, adding a theme, stocks and the guides are pages of the
  website that the app shows inside itself (`src/mobile/site-page.tsx`), with the app's
  own sign-in cookies, so nobody signs in twice.
- **Google TV and Android TV.** It shows `home.bundu.family` and nothing else, so what
  the family sees changes with the website, not with an app update.
- **Apple TV.** Apple TV has no web view, so this app draws its own screens and gets
  its data from the website's API. A change to the display needs making here too, and
  an app update. It has no family calls, quests, share prices or exchange rates.

`index.ts` picks the TV half or the phone half when the app starts. Android has one
build for both. Apple needs two, so the profiles that end in `-mobile` in `eas.json`
build for iPhone and iPad, and the others for Apple TV. `app.config.js` holds what
differs.

## Signing in on a phone or tablet

The app opens WorkOS's page through `/api/auth/login`, and comes back to
`family.bundu.home://signed-in` with a code. Only the app that started can use that
code (PKCE). `/api/auth/app` swaps it for the same cookies a browser gets. The rules
that both sides share are in `../lib/auth/app-sign-in.ts`.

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

`modules/live-socket` is the live connection of the chat and calls on Apple devices. React
Native's own one stops at TLS 1.2 there, and home.bundu.family accepts nothing older than
1.3. Open every live connection with `openLiveSocket` in `src/live-socket.ts`.

## The locked chat

`modules/family-seal` is the encryption library of `../seal`, and `src/seal/` is what the
app does with it. The keys stay in a folder that no backup copies. Apple TV may clear
that folder when it runs out of space, and a parent then lets the TV in again.

Only a profile with `SEAL_IN_APP=1` in `eas.json` gets the library. Expo's build machine
makes it first (`scripts/build-seal.sh`), and removes the module from every other build.
Before the store profiles get it:

- `usesNonExemptEncryption` in `app.json` and the answers in App Store Connect have to
  say that the app has encryption of its own.
- Fawcee has to say yes to switching the locked chat on for a family.

`sample-locked` has a made-up family with real keys. Build it for Android and iOS, then
run the workflow `.eas/workflows/locked-chat.yml`. A phone lets a second device in, both
read each other, and the second one is taken out again. An Apple TV asks to be let in.

## Releasing

Merging a qualifying change to `tv/` runs normal CI, tags the version `tv-v…`, and
creates a GitHub release. It does **not** spend Expo build credits. Batch several
changes into one deliberate tester release instead of building every tag.

To send a chosen version to Google Play internal testing and TestFlight, use a clean
checkout of its exact `tv-vX.Y.Z` tag (created after this workflow was introduced),
then dispatch the **Release the TV app** Expo workflow with that same tag. For example:

```sh
# Run from a clean checkout of the desired release tag, in tv/.
eas workflow:run .eas/workflows/release.yml -F release_tag=tv-vX.Y.Z
```

The workflow refuses a missing or mismatched tag before any store build. It queues
releases one at a time, and the newest waiting release replaces older waiting ones.
Check the Expo dashboard before dispatching: do not start a second run for the same
version. The workflow still builds, checks and submits all three app variants.

- The pull request's title decides the version: `feat:` raises the middle number,
  anything else the last. A major is made by hand, by running **Release TV app** from
  the Actions tab with `bump: major`.
- The iPhone and iPad build waits for the Apple TV one. Expo keeps one App Store
  profile per app id, and swaps it for the other platform's in between.
- Expo counts the build numbers. Leave `version` in `app.json` alone.
- The Expo project's GitHub base directory must be `tv`.

The store keys and signing keys stay in Expo.

Two more profiles build apps to try: for a simulator on Apple's side, and an APK on
Android. Add `-mobile` for iPhone and iPad. Prefer normal CI and local simulator/device
checks while iterating. A cloud sample build is a paid action: make one per platform,
profile and tested commit only when needed; reuse its artifact for repeat test runs.
The location workflows find an exact-commit `sample` (Android) or `sample-mobile`
(iOS simulator) build and wait for a matching in-progress build. If none exists,
they fail without rebuilding. Build it explicitly once, only if a device check is
needed, then rerun the workflow on the same commit.

- `preview` opens the real family home.
- `sample` has made-up data, so every screen can be tried without a family's account.
  It doesn't change Google TV, which always shows the website.
  The workflow `.eas/workflows/tour-apple-tv.yml` uses the newest one with the remote
  alone, and saves a picture of every screen.
- `store-pictures` is `sample` with a family that reads well in the app stores. Build it for
  iOS, then run the workflow `store-apple-tv.yml` for the App Store's Apple TV pictures.
- To try the chat and a family call on Android, build `sample` and run the workflow
  `.eas/workflows/call-on-android.yml`. It does both on an emulator, and
  keeps pictures and the phone's log.
- `.eas/workflows/store-pictures-android.yml` walks through the newest Android
  `store-pictures` build on a phone and a tablet, and keeps the pictures for Google Play.
- `store/` holds the pictures and texts of the App Store pages. Change them there, not on Apple's
  site: the next upload replaces what is on the page. After changing them,
  run the workflow `store-listing.yml`. It saves a draft and sends nothing to review. Expo has
  no such command for Google Play, so the pictures in `store/google-play/` go up by hand.
