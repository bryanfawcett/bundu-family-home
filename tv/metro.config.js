const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The Apple TV app draws the same theme pictures as the site.
config.watchFolders = [path.resolve(__dirname, "../public/themes")];
// They sit outside this folder, so they need telling where the packages are.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
