import { useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as SplashScreen from "expo-splash-screen";
import House from "lucide-react-native/icons/house";
import MessageCircle from "lucide-react-native/icons/message-circle";
import Settings from "lucide-react-native/icons/settings";
import Video from "lucide-react-native/icons/video";
import { lightAt } from "../../../lib/signage/daylight";
import {
  fetchNews,
  fetchPlace,
  fetchWeather,
  signOut,
  SignedOutError,
} from "../apple/api";
import { LightContext } from "../apple/light";
import { MotionContext } from "../apple/motion";
import type { Place } from "../apple/preferences";
import { fonts, Text } from "../apple/text";
import { themeLook } from "../apple/theme-look";
import { useFamilyThemes } from "../apple/use-family-themes";
import { useNow } from "../apple/use-now";
import { useRefreshed } from "../apple/use-refreshed";
import { CallScreen } from "./call-screen";
import { FamilyScreen } from "./family-screen";
import { HomeScreen } from "./home-screen";
import { ColoursProvider, useColours } from "./look";
import { Button, PageTitle, Words } from "./parts";
import { SettingsScreen } from "./settings-screen";
import { SignInScreen } from "./sign-in-screen";
import { forgetMessages } from "./storage";
import { useFamily } from "./use-family";
import { usePreferences } from "./use-preferences";
import { isWide } from "./words";

/** The family home on phones and tablets. TVs have ../app instead. */

void SplashScreen.preventAutoHideAsync();

const HALF_HOUR = 30 * 60_000;
const RETRY_MS = 30_000;

const PAGES = [
  { id: "home", label: "Home", icon: House },
  { id: "family", label: "Family", icon: MessageCircle },
  { id: "call", label: "Call", icon: Video },
  { id: "settings", label: "Settings", icon: Settings },
] as const;
type Page = (typeof PAGES)[number]["id"];

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const change = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => change.remove();
  }, []);
  return reduced;
}

function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener("keyboardDidShow", () =>
      setTyping(true),
    );
    const hidden = Keyboard.addListener("keyboardDidHide", () =>
      setTyping(false),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return typing;
}

/** Along the bottom of a phone, and down the side of a tablet. */
function Navigation({
  page,
  wide,
  onOpen,
}: {
  page: Page;
  wide: boolean;
  onOpen: (page: Page) => void;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        { backgroundColor: colours.card, borderColor: colours.border },
        wide
          ? [
              styles.side,
              {
                paddingTop: insets.top + 16,
                paddingLeft: insets.left,
                paddingBottom: insets.bottom,
              },
            ]
          : [
              styles.bottom,
              {
                paddingBottom: insets.bottom,
                paddingLeft: insets.left,
                paddingRight: insets.right,
              },
            ],
      ]}
    >
      {PAGES.map(({ id, label, icon: Shape }) => {
        const active = id === page;
        const color = active ? colours.primary : colours.muted;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onOpen(id)}
            style={[styles.tab, !wide && styles.fill]}
          >
            <View
              style={[
                styles.tabIcon,
                active && { backgroundColor: colours.open },
              ]}
            >
              <Shape size={24} color={color} />
            </View>
            <Text
              // Larger text would push the four of them off a phone.
              maxFontSizeMultiplier={1.3}
              style={[
                styles.tabLabel,
                { color },
                active && { fontFamily: fonts.semibold },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SignedIn({
  here,
  onSignedOut,
}: {
  here: Place;
  onSignedOut: () => void;
}) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = isWide(width, height);
  const typing = useTyping();
  const [page, setPage] = useState<Page>("home");
  const [preferences, change] = usePreferences();

  useEffect(() => {
    if (!preferences.keepScreenOn) return;
    void activateKeepAwakeAsync();
    return () => void deactivateKeepAwake();
  }, [preferences.keepScreenOn]);

  // Back goes to Home first, and leaves only from there.
  useEffect(() => {
    if (page === "home") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      setPage("home");
      return true;
    });
    return () => back.remove();
  }, [page]);

  const onError = useCallback(
    (error: unknown) => {
      if (error instanceof SignedOutError) onSignedOut();
    },
    [onSignedOut],
  );
  const latest = useRefreshed(fetchPlace, HALF_HOUR, onError);
  const place = preferences.place ?? latest.data ?? here;
  const { lat, lon, name } = place;
  const loadWeather = useCallback(
    () => fetchWeather({ lat, lon, name }),
    [lat, lon, name],
  );
  const weather = useRefreshed(
    preferences.weather ? loadWeather : null,
    HALF_HOUR,
  );
  const news = useRefreshed(
    preferences.news ? fetchNews : null,
    HALF_HOUR / 3,
    onError,
  );
  const family = useFamily(onSignedOut);
  const themes = useFamilyThemes(page === "settings", onError);
  const light = lightAt(useNow(), place);
  const look = themeLook(preferences.theme, themes, light);

  return (
    <LightContext value={light}>
      <StatusBar barStyle={page === "home" ? "light-content" : "default"} />
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          styles.fill,
          { backgroundColor: colours.background },
          wide && styles.row,
        ]}
      >
        {wide && <Navigation wide page={page} onOpen={setPage} />}
        <View style={styles.fill}>
          {page === "home" && (
            <HomeScreen
              wide={wide}
              preferences={preferences}
              look={look}
              room={family.room}
              place={place}
              weather={weather}
              headlines={news.data ?? []}
              onOpenFamily={() => setPage("family")}
            />
          )}
          <View
            style={[
              styles.fill,
              {
                paddingTop: insets.top,
                paddingRight: insets.right,
                paddingBottom: wide && !typing ? insets.bottom : 0,
                paddingLeft: wide ? 0 : insets.left,
              },
              page === "home" && styles.away,
            ]}
          >
            {/* It stays, so nobody loses what they were writing. */}
            <View style={[styles.fill, page !== "family" && styles.away]}>
              <FamilyScreen
                family={family}
                wide={wide}
                clockFormat={preferences.clockFormat}
              />
            </View>
            {page === "call" && <CallScreen />}
            {page === "settings" && (
              <SettingsScreen
                wide={wide}
                preferences={preferences}
                themes={themes}
                place={place}
                onChange={change}
                onSignOut={async () => {
                  await signOut();
                  forgetMessages();
                  onSignedOut();
                }}
              />
            )}
          </View>
        </View>
        {!wide && !typing && (
          <Navigation wide={false} page={page} onOpen={setPage} />
        )}
      </KeyboardAvoidingView>
    </LightContext>
  );
}

type Session =
  | { status: "checking" | "signed-out" | "unreachable" }
  | { status: "signed-in"; here: Place };

function Session() {
  const colours = useColours();
  const [session, setSession] = useState<Session>({ status: "checking" });

  const check = useCallback(async () => {
    try {
      setSession({ status: "signed-in", here: await fetchPlace() });
    } catch (error) {
      setSession({
        status: error instanceof SignedOutError ? "signed-out" : "unreachable",
      });
    }
  }, []);
  const handleSignedOut = useCallback(
    () => setSession({ status: "signed-out" }),
    [],
  );

  useEffect(() => {
    if (session.status === "checking") void check();
    else SplashScreen.hide();
    if (session.status !== "unreachable") return;
    const timer = setInterval(check, RETRY_MS);
    return () => clearInterval(timer);
  }, [session.status, check]);

  switch (session.status) {
    case "checking":
      return <View style={[styles.fill, { backgroundColor: "#1a0a2e" }]} />;
    case "signed-out":
      return <SignInScreen onSignedIn={check} />;
    case "unreachable":
      return (
        <View style={[styles.stuck, { backgroundColor: colours.background }]}>
          <PageTitle>Your family home can&apos;t be reached</PageTitle>
          <Words>Check that you are online. It keeps trying on its own.</Words>
          <Button onPress={() => void check()}>Try again</Button>
        </View>
      );
    case "signed-in":
      return <SignedIn here={session.here} onSignedOut={handleSignedOut} />;
  }
}

export default function MobileApp() {
  const reducedMotion = useReducedMotion();
  return (
    <SafeAreaProvider>
      <ColoursProvider>
        <MotionContext value={!reducedMotion}>
          <Session />
        </MotionContext>
      </ColoursProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row" },
  away: { display: "none" },
  bottom: { flexDirection: "row", borderTopWidth: 1 },
  side: { width: 104, gap: 8, borderRightWidth: 1 },
  tab: { minHeight: 64, alignItems: "center", justifyContent: "center" },
  tabIcon: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16 },
  tabLabel: { fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  stuck: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
});
