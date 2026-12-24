module.exports = {
  dependencies: {
    // Apple's apps draw their own screens. Only Google TV shows the website.
    "react-native-webview": { platforms: { ios: null } },
  },
};
