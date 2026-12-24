module.exports = {
  dependencies: {
    // Apple TV has no web view at all, so it draws its own screens.
    "react-native-webview": { platforms: { ios: null } },
    // Only those screens draw with this.
    "react-native-svg": { platforms: { android: null } },
  },
};
