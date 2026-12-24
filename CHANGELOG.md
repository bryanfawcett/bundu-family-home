# Changelog

## [Unreleased]

### Added

- A Google TV app, in `tv/`. It opens the family home with nothing to type, and Back
  and the arrow keys work the way they do in other TV apps. If the page keeps
  crashing it says so and retries, instead of leaving a black screen. An Expo
  workflow, run by hand, builds it and sends it to Play's internal testing.
- Everything in settings can be reached with a TV remote.
- Settings has a switch to keep the screen on. It is off in the TV app, so the TV
  sleeps as usual, and on in a browser.
- A new device signs in with a code or a QR code that you approve on your phone.
  Only members of an approved family organization in WorkOS get in, and nothing
  else in the app opens before that. Set `WORKOS_CLIENT_ID` and
  `FAMILY_ORGANIZATION_IDS`, or the app stays closed.
- Settings has a button to sign the device out. Moving a device to another family
  clears the settings the last one left on it.

### Changed

- The app runs on a Cloudflare Worker at `home.bundu.family` instead of Vercel. The
  display takes its rough location from Cloudflare.

### Removed

- The Vercel settings, the Python health check (now part of the app) and the
  price update schedule, which had no database to update.

### Fixed

- Share prices load again. The source had started to refuse the app's requests.

- The support form no longer claims to have sent a message it dropped. It opens
  the message in the visitor's email app and says that they still need to send it.
- The display draws the forecast itself instead of embedding a page whose menu
  covered it.
- Share prices show in US dollars, and in Singapore dollars only on a display in
  Singapore.

### Security

- Patched `cross-spawn`, `ws`, `parse5`, `vite`, `css-what` and `domutils`.
- CI runs on Node 24; Node 20 no longer gets security fixes.
