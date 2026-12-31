// app.json holds everything that all builds share. A release's version comes from
// the git tag, which .eas/workflows/release.yml passes in.
//
// Android has one build for TVs, phones and tablets. Apple needs two, so the
// profiles in eas.json that end in "-mobile" set MOBILE_APP for iPhone and iPad.
const {
  copyFileSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} = require("node:fs");
const { join } = require("node:path");
const {
  withAndroidManifest,
  withDangerousMod,
  withPlugins,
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

/** Where an iPhone keeps what the app and its widgets share. */
const APP_GROUP = "group.family.bundu.home";

const board = {
  name: "FamilyWidget",
  displayName: "Family board",
  description: "The newest notice, and who is on a call.",
};
const weather = {
  name: "WeatherWidget",
  displayName: "Weather",
  description: "The weather at your place.",
};
const countdown = {
  name: "CountdownWidget",
  displayName: "Countdown",
  description: "How many sleeps to a day you choose in the app.",
};
/** What people can put on a home or lock screen: src/mobile/widgets. */
const WIDGETS = [
  {
    ...board,
    ios: {
      contentMarginsDisabled: true,
      supportedFamilies: [
        "systemSmall",
        "systemMedium",
        "accessoryRectangular",
      ],
    },
    android: {
      minWidth: 180,
      minHeight: 110,
      targetCellWidth: 3,
      targetCellHeight: 2,
      resizeMode: "both",
    },
  },
  ...[weather, countdown].map((widget) => ({
    ...widget,
    ios: {
      contentMarginsDisabled: true,
      supportedFamilies: ["systemSmall", "accessoryCircular"],
    },
    android: {
      minWidth: 110,
      minHeight: 110,
      targetCellWidth: 2,
      targetCellHeight: 2,
      resizeMode: "both",
    },
  })),
];

/**
 * The scenes that Android's widgets draw by name, and what the phone's own list
 * of widgets shows before anyone adds one. scripts/paint-widgets.py paints both.
 */
const withWidgetPictures = (config) =>
  withDangerousMod(config, [
    "android",
    (result) => {
      const { projectRoot, platformProjectRoot } = result.modRequest;
      const res = join(platformProjectRoot, "app/src/main/res");
      const from = join(projectRoot, "assets/widgets");
      const to = join(res, "drawable-nodpi");
      mkdirSync(to, { recursive: true });
      for (const name of readdirSync(from)) {
        // The other sizes are for iPhone.
        if (/_(wide|small)_/.test(name)) continue;
        copyFileSync(join(from, name), join(to, `widget_${name}`));
      }
      const mark = join(projectRoot, "assets/android/notification.png");
      copyFileSync(mark, join(to, "widget_mark.png"));
      for (const [info, preview] of [
        ["family_widget", "board"],
        ["weather_widget", "weather"],
        ["countdown_widget", "countdown"],
      ]) {
        const file = join(res, `xml/${info}_info.xml`);
        const xml = readFileSync(file, "utf8");
        writeFileSync(
          file,
          xml.replace(
            "<appwidget-provider",
            `<appwidget-provider android:previewImage="@drawable/widget_${preview}_preview"`,
          ),
        );
      }
      return result;
    },
  ]);

/** The Apple TV app has no widgets, so there only Android gets them. */
const withWidgets = (config) => {
  const options = { enableAndroid: true, widgets: WIDGETS };
  if (isMobileOnly) {
    options.bundleIdentifier = "family.bundu.home.widgets";
    options.groupIdentifier = APP_GROUP;
    return withPlugins(config, [["expo-widgets", options]]);
  }
  const { ios, ...rest } = config;
  return { ...withPlugins(rest, [["expo-widgets", options]]), ios };
};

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
    entitlements: { "com.apple.security.application-groups": [APP_GROUP] },
    ...(isMobileOnly && {
      supportsTablet: true,
      userInterfaceStyle: "automatic",
      infoPlist: {
        // A call goes on while another app is open.
        UIBackgroundModes: ["audio"],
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
    ...(isMobileOnly ? ["expo-background-task"] : []),
    // Mods run last to first, and this one changes files that withWidgets writes.
    withWidgetPictures,
    withWidgets,
    // The Apple TV app says that it can get notifications too, and never asks for
    // any. Both Apple builds share one app id, and Expo can turn off there what
    // the build at hand doesn't name. The same goes for APP_GROUP.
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
