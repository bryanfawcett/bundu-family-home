import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as SplashScreen from "expo-splash-screen";
import { START_URL, isHome, keepsCrashing, readMessage } from "./home";
import { colors } from "./colors";
import { report } from "./monitoring";

void SplashScreen.preventAutoHideAsync();

/** How often to look for the family home again while it can't be reached. */
const RETRY_MS = 30_000;

/** The page takes the opening picture away itself. This is for when it can't. */
const READY_MS = 5_000;

const PROBLEMS = {
  unreachable: {
    heading: "Your family home can't be reached",
    detail: "Check that this TV is online. It keeps trying on its own.",
  },
  crashing: {
    heading: "Your family home stopped working",
    detail: "Restarting the TV may help. It keeps trying on its own.",
  },
};

const CLOSE_SETTINGS = `
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  true;
`;

export default function App() {
  const webView = useRef<WebView<object>>(null);
  const settingsOpen = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const pictureOpacity = useRef(new Animated.Value(0)).current;
  const [opened, setOpened] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  const lastCrash = useRef<number | null>(null);

  const load = useCallback(() => {
    settingsOpen.current = false;
    setProblem(null);
    setAttempt((n) => n + 1);
  }, []);

  const giveUp = useCallback((reason: keyof typeof PROBLEMS) => {
    settingsOpen.current = false;
    deactivateKeepAwake();
    setProblem(reason);
    SplashScreen.hide();
  }, []);

  // Back closes settings first. After that it leaves for the TV's home screen,
  // which is what every other TV app does.
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!settingsOpen.current) return false;
      webView.current?.injectJavaScript(CLOSE_SETTINGS);
      return true;
    });
    return () => back.remove();
  }, []);

  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(load, RETRY_MS);
    return () => clearTimeout(timer);
  }, [problem, load]);

  const handleCrash = () => {
    const now = Date.now();
    const again = keepsCrashing(lastCrash.current, now);
    lastCrash.current = now;
    if (again) {
      report("The page keeps crashing");
      giveUp("crashing");
    } else load();
  };

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (!isHome(nativeEvent.url)) return;
    const message = readMessage(nativeEvent.data);
    if (message?.type === "ready") setOpened(true);
    if (message?.type === "settings") settingsOpen.current = message.open;
    if (message?.type === "keep-awake") {
      if (message.on) void activateKeepAwakeAsync();
      else void deactivateKeepAwake();
    }
  };

  if (problem) {
    return (
      <View style={styles.problem}>
        <Text style={styles.heading}>{PROBLEMS[problem].heading}</Text>
        <Text style={styles.detail}>{PROBLEMS[problem].detail}</Text>
        <Pressable
          hasTVPreferredFocus
          accessibilityRole="button"
          onPress={load}
          style={({ focused }) => [styles.button, focused && styles.focused]}
        >
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <WebView<object>
        key={attempt}
        ref={webView}
        source={{ uri: START_URL }}
        style={styles.screen}
        // The library hands any other origin to a browser, so let every one
        // through here and refuse it below instead.
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={({ url }) => isHome(url)}
        setSupportMultipleWindows={false}
        mixedContentMode="never"
        allowFileAccess={false}
        overScrollMode="never"
        onMessage={handleMessage}
        onLoadStart={() => {
          settingsOpen.current = false;
        }}
        onLoadEnd={() => {
          setTimeout(() => setOpened(true), READY_MS);
          webView.current?.requestFocus();
        }}
        onError={() => giveUp("unreachable")}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.statusCode >= 500) giveUp("unreachable");
        }}
        onRenderProcessGone={handleCrash}
      />
      {/* Android's own opening screen only has room for a small icon, so it
          stays plain until this picture can fill the screen. */}
      {!opened && (
        <View style={[styles.opening, styles.plain]}>
          <Animated.Image
            source={require("../assets/opening.png")}
            style={[styles.opening, { opacity: pictureOpacity }]}
            resizeMode="cover"
            fadeDuration={0}
            onLoadEnd={() => {
              SplashScreen.hide();
              Animated.timing(pictureOpacity, {
                toValue: 1,
                duration: 400,
                useNativeDriver: true,
              }).start();
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  opening: { position: "absolute", width: "100%", height: "100%" },
  plain: { backgroundColor: colors.background },
  problem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 48,
    paddingVertical: 27,
    backgroundColor: colors.background,
  },
  heading: { color: colors.text, fontSize: 32, fontWeight: "600" },
  detail: { color: colors.text, fontSize: 18, marginTop: 14 },
  button: {
    minHeight: 48,
    justifyContent: "center",
    marginTop: 28,
    paddingHorizontal: 28,
    borderRadius: 999,
    borderWidth: 4,
    borderColor: "transparent",
    backgroundColor: colors.text,
  },
  focused: { borderColor: colors.focus },
  buttonText: { color: colors.background, fontSize: 18, fontWeight: "600" },
});
