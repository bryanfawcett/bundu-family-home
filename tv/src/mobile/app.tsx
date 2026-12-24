import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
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
import CircleUser from "lucide-react-native/icons/circle-user";
import House from "lucide-react-native/icons/house";
import MessageCircle from "lucide-react-native/icons/message-circle";
import Palette from "lucide-react-native/icons/palette";
import Video from "lucide-react-native/icons/video";
import { lightAt } from "../../../lib/signage/daylight";
import {
  fetchNews,
  fetchPlace,
  fetchWeather,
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
import { endSession, fetchOnCall, fetchStatus } from "./api";
import { CallScreen } from "./call-screen";
import { FamilyScreen } from "./family-screen";
import { HomeScreen } from "./home-screen";
import { ColoursProvider, DarkColours, useColours } from "./look";
import { Button, PageTitle, Words } from "./parts";
import { ProfileScreen } from "./profile-screen";
import { SignInScreen } from "./sign-in-screen";
import { forgetPerson, readPlace, savePlace } from "./storage";
import { SitePages } from "./site-page";
import { ThemesScreen } from "./themes-screen";
import { useFamily } from "./use-family";
import { usePreferences } from "./use-preferences";
import { useWhereIAm } from "./use-where-i-am";
import { isWide } from "./words";

/** The family home on phones and tablets. TVs have ../app instead. */

void SplashScreen.preventAutoHideAsync();

const HALF_HOUR = 30 * 60_000;
const STATUS_MS = 5 * 60_000;
const RETRY_MS = 30_000;
const ON_CALL_MS = 15_000;

/** The same sections in the same order as the website (app-nav.tsx). */
const PAGES = [
  { id: "home", label: "Home", icon: House },
  { id: "family", label: "Family", icon: MessageCircle },
  { id: "call", label: "Call", icon: Video },
  { id: "themes", label: "Themes", icon: Palette },
  { id: "profile", label: "Profile", icon: CircleUser },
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
              // Larger text would push the five of them off a phone.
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
  const [onCall, setOnCall] = useState(false);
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
  const whereIAm = useWhereIAm();
  const place = preferences.place ?? whereIAm.place ?? latest.data ?? here;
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
  const status = useRefreshed(
    page === "family" || page === "profile" || page === "call"
      ? fetchStatus
      : null,
    STATUS_MS,
    onError,
  );
  const calling =
    useRefreshed(
      family.room?.me.joined && (page === "home" || page === "family")
        ? fetchOnCall
        : null,
      ON_CALL_MS,
      onError,
    ).data ?? [];
  const themes = useFamilyThemes(page === "themes", onError);
  const light = lightAt(useNow(), place);
  const look = themeLook(preferences.theme, themes, light);

  const bar = <Navigation wide={wide} page={page} onOpen={setPage} />;
  const navigation = page === "home" ? <DarkColours>{bar}</DarkColours> : bar;

  return (
    <LightContext value={light}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          styles.fill,
          { backgroundColor: colours.background },
          wide && styles.row,
        ]}
      >
        {wide && !onCall && navigation}
        <View style={styles.fill}>
          {page === "home" && (
            <HomeScreen
              wide={wide}
              preferences={preferences}
              look={look}
              room={family.room}
              problem={family.problem}
              place={place}
              whereIAm={whereIAm}
              weather={weather}
              headlines={news.data ?? []}
              onCall={calling}
              onOpenFamily={() => setPage("family")}
              onOpenCall={() => setPage("call")}
            />
          )}
          <View
            style={[
              styles.fill,
              // A call goes to the edges, and keeps clear of them by itself.
              !onCall && {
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
                status={status}
                onCall={calling}
                shown={page === "family"}
                wide={wide}
                clockFormat={preferences.clockFormat}
                onOpenCall={() => setPage("call")}
              />
            </View>
            {page === "call" && (
              <CallScreen
                name={status.data?.name ?? ""}
                keepScreenOn={preferences.keepScreenOn}
                onCall={setOnCall}
                onSignedOut={onSignedOut}
              />
            )}
            {page === "themes" && (
              <ThemesScreen
                themes={themes}
                chosen={preferences.theme}
                onChoose={(theme) => change({ theme })}
              />
            )}
            {page === "profile" && (
              <ProfileScreen
                wide={wide}
                preferences={preferences}
                status={status}
                room={family.room}
                place={place}
                whereIAm={whereIAm}
                onChange={change}
                onSignOut={async () => {
                  await endSession();
                  onSignedOut();
                }}
              />
            )}
          </View>
        </View>
        {!wide && !typing && !onCall && navigation}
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

  const checks = useRef(0);

  const handleSignedOut = useCallback(() => {
    forgetPerson();
    setSession({ status: "signed-out" });
  }, []);
  const check = useCallback(async () => {
    checks.current += 1;
    const turn = checks.current;
    try {
      const here = await fetchPlace();
      savePlace(here);
      if (turn === checks.current) setSession({ status: "signed-in", here });
    } catch (error) {
      // A later check knows better.
      if (turn !== checks.current) return;
      if (error instanceof SignedOutError) return handleSignedOut();
      const here = readPlace();
      setSession(
        here ? { status: "signed-in", here } : { status: "unreachable" },
      );
    }
  }, [handleSignedOut]);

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
      return (
        <SitePages onSignedOut={handleSignedOut}>
          <SignedIn here={session.here} onSignedOut={handleSignedOut} />
        </SitePages>
      );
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
