const isMobileOnly = process.env.MOBILE_APP === "1";
/** The Apple TV app has no camera or web pages, and iPhone and iPad have a build of their own. */
const phones = isMobileOnly ? {} : { platforms: { ios: null } };

module.exports = {
  dependencies: {
    // Google TV shows the website, and phones and tablets show pages of it.
    // Apple TV can't.
    "react-native-webview": phones,
    "react-native-webrtc": phones,
    "react-native-incall-manager": phones,
  },
};
