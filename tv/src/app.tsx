import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as SplashScreen from "expo-splash-screen";
import { START_URL, isHome, readMessage } from "./home";
import { colors } from "./colors";

void SplashScreen.preventAutoHideAsync();

/** How often to look for the family home again while it can't be reached. */
const RETRY_MS = 30_000;

const CLOSE_SETTINGS = `
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  true;
`;

export default function App() {
  const webView = useRef<WebView<object>>(null);
  const settingsOpen = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [unreachable, setUnreachable] = useState(false);

  const load = useCallback(() => {
    settingsOpen.current = false;
    setUnreachable(false);
    setAttempt((n) => n + 1);
  }, []);

  const giveUp = useCallback(() => {
    settingsOpen.current = false;
    deactivateKeepAwake();
    setUnreachable(true);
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
    if (!unreachable) return;
    const timer = setTimeout(load, RETRY_MS);
    return () => clearTimeout(timer);
  }, [unreachable, load]);

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (!isHome(nativeEvent.url)) return;
    const message = readMessage(nativeEvent.data);
    if (message?.type === "settings") settingsOpen.current = message.open;
    if (message?.type === "keep-awake") {
      if (message.on) void activateKeepAwakeAsync();
      else void deactivateKeepAwake();
    }
  };

  if (unreachable) {
    return (
      <View style={styles.problem}>
        <Text style={styles.heading}>Your family home can't be reached</Text>
        <Text style={styles.detail}>
          Check that this TV is online. It keeps trying on its own.
        </Text>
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
          SplashScreen.hide();
          webView.current?.requestFocus();
        }}
        onError={giveUp}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.statusCode >= 500) giveUp();
        }}
        // The TV reclaims memory from pages; start again instead of closing.
        onRenderProcessGone={load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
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
