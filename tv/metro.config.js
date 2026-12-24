const path = require("node:path");
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

// The Apple TV app draws the same theme pictures as the site, and shares its
// rules for uploaded themes, countdowns and error reports.
config.watchFolders = [
  path.resolve(__dirname, "../public/themes"),
  path.resolve(__dirname, "../lib"),
];
// They sit outside this folder, so they need telling where the packages are.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
