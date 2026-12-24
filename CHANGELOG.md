# Changelog

## [Unreleased]

### Added

- A new device signs in with a code or a QR code that you approve on your phone.
  Only members of an approved family organization in WorkOS get in, and nothing
  else in the app opens before that. Set `WORKOS_CLIENT_ID` and
  `FAMILY_ORGANIZATION_IDS`, or the app stays closed.
- Settings has a button to sign the device out. Moving a device to another family
  clears the settings the last one left on it.

### Fixed

- The support form no longer claims to have sent a message it dropped. It opens
  the message in the visitor's email app and says that they still need to send it.
- The display draws the forecast itself instead of embedding a page whose menu
  covered it.
- Share prices show in US dollars, and in Singapore dollars only on a display in
  Singapore.

### Security

- Patched `cross-spawn`, `ws`, `parse5`, `vite`, `css-what` and `domutils`.
- CI runs on Node 24; Node 20 no longer gets security fixes.
