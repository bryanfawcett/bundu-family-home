// app.json holds everything that all builds share. A release's version comes from
// the git tag, which .eas/workflows/release.yml passes in.
//
// Android has one build for TVs, phones and tablets. Apple needs two, so the
// profiles in eas.json that end in "-mobile" set MOBILE_APP for iPhone and iPad.
const {
  withAndroidManifest,
  withEntitlementsPlist,
} = require("expo/config-plugins");

const isMobileOnly = process.env.MOBILE_APP === "1";
// Google's file for sending to Android phones. This repository is public, so
// Expo holds it, as the file variable GOOGLE_SERVICES_JSON.
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
const TV = "@react-native-tvos/config-tv";
const FONTS = "expo-font";
const SPLASH = "expo-splash-screen";

/** One plugin of app.json, for phones as well as TVs. */
function forEveryScreen(plugin) {
  const [name, options] = [plugin].flat();
  if (name === TV) {
    // Phones have a round or square icon of their own, which a TV icon replaces.
    const { androidTVIcon, ...rest } = options;
    return [name, { ...rest, isTV: !isMobileOnly, androidTVRequired: false }];
  }
  // The Android screens that aren't the website need the fonts too.
  if (name === FONTS) return [name, { fonts: options.ios.fonts }];
  // The opening picture has a TV's shape, so iPhone and iPad show the icon.
  if (name === SPLASH && isMobileOnly) {
    const { backgroundColor } = options;
    const image = "./assets/icon.png";
    return [name, { backgroundColor, image, imageWidth: 160 }];
  }
  return plugin;
}

const CAMERA =
  "Your family sees you while you are on a family call, and only then.";
const MICROPHONE =
  "Your family hears you while you are on a family call, and only then.";
const LOCATION =
  "Your rough position gives the weather, and day and night, where you are. Only while the app is open.";

// Apple asks for these words because of the part that shows the photos. It
// gives the app only what someone picks, so an iPhone never shows the question.
const PHOTOS = "The app gets only the photo you choose to send to your family.";

/**
 * TVs have no camera, microphone or location. Google Play would hide
 * the app from them, because asking for a permission implies needing the part.
 */
const withOptionalHardware = (config) =>
  withAndroidManifest(config, (result) => {
    const { manifest } = result.modResults;
    const features = (manifest["uses-feature"] ??= []);
    for (const part of [
      "camera",
      "camera.any",
      "camera.autofocus",
      "camera.front",
      "microphone",
      "location",
      "location.gps",
      "location.network",
    ]) {
      features.push({
        $: {
          "android:name": `android.hardware.${part}`,
          "android:required": "false",
        },
      });
    }
    return result;
  });

module.exports = ({ config }) => ({
  ...config,
  version: process.env.TV_APP_VERSION || config.version,
  orientation: "default",
  // Where signing in comes back to: lib/auth/app-sign-in.ts.
  scheme: "family.bundu.home",
  // Android can't be told of anything until Google's file is there.
  extra: { ...config.extra, canNotifyAndroid: !!googleServicesFile },
  ios: {
    ...config.ios,
    ...(isMobileOnly && {
      supportsTablet: true,
      userInterfaceStyle: "automatic",
      infoPlist: {
        NSCameraUsageDescription: CAMERA,
        NSMicrophoneUsageDescription: MICROPHONE,
        NSPhotoLibraryUsageDescription: PHOTOS,
        NSLocationWhenInUseUsageDescription: LOCATION,
      },
    }),
  },
  android: {
    ...config.android,
    ...(googleServicesFile && { googleServicesFile }),
    permissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.MODIFY_AUDIO_SETTINGS",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.ACCESS_COARSE_LOCATION",
      // The call's sound library holds the phone awake, and crashes without it.
      "android.permission.WAKE_LOCK",
    ],
    blockedPermissions: [
      ...config.android.blockedPermissions,
      // Its library asks for the exact position too, which nothing here needs.
      "android.permission.ACCESS_FINE_LOCATION",
    ],
    userInterfaceStyle: "automatic",
    adaptiveIcon: {
      foregroundImage: "./assets/android/icon-front.png",
      backgroundImage: "./assets/android/icon-back.png",
    },
  },
  plugins: [
    ...config.plugins.map(forEveryScreen),
    "expo-sqlite",
    [
      "expo-location",
      {
        // Listed for Apple TV too, or Expo adds sentences of its own there.
        locationWhenInUsePermission: isMobileOnly && LOCATION,
        locationAlwaysPermission: false,
        locationAlwaysAndWhenInUsePermission: false,
        locationFullAccuracyPermission: false,
        motionUsagePermission: false,
        isIosReducedAccuracyByDefault: isMobileOnly,
      },
    ],
    withOptionalHardware,
    // The Apple TV app says that it can get notifications too, and never asks for
    // any. Both Apple builds share one app id, and Expo turns off there what the
    // build at hand doesn't name.
    [
      "expo-notifications",
      {
        icon: "./assets/android/notification.png",
        color: "#4e342e",
        defaultChannel: "messages",
        mode: "production",
      },
    ],
  ],
});
