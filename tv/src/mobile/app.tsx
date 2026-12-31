import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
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
import type { MessageKind } from "../../../lib/family/messages";
import { lightAt } from "../../../lib/signage/daylight";
import { fetchPlace, fetchWeather, SignedOutError } from "../apple/api";
import { LightContext } from "../apple/light";
import { MotionContext } from "../apple/motion";
import type { Place } from "../apple/preferences";
import { themeLook } from "../apple/theme-look";
import { useFamilyThemes } from "../apple/use-family-themes";
import { useNow } from "../apple/use-now";
import { useRefreshed } from "../apple/use-refreshed";
import { colors } from "../colors";
import { report } from "../monitoring";
import { endSession, fetchOnCall, fetchStatus } from "./api";
import { hideCall } from "./call-notice";
import { CallScreen } from "./call-screen";
import { FamilyScreen } from "./family-screen";
import { HomeScreen } from "./home-screen";
import { ColoursProvider, DarkColours, useColours } from "./look";
import {
  barClearance,
  BottomBar,
  Header,
  MineralStrip,
  Sidebar,
  type Open,
  type PageId,
  type Part,
} from "./navigation";
import { Button, FootContext, PageTitle, Words } from "./parts";
import { profilePart, ProfileScreen } from "./profile-screen";
import { SearchScreen } from "./search-screen";
import { settingsPart, SettingsScreen, SignOutRow } from "./settings-screen";
import { SignInScreen } from "./sign-in-screen";
import { forgetPerson, readPlace, savePlace } from "./storage";
import { SitePages } from "./site-page";
import { ThemesScreen } from "./themes-screen";
import { useFamily } from "./use-family";
import { usePreferences } from "./use-preferences";
import {
  stopNotifications,
  useNotifications,
  useNotificationTaps,
  useOnScreen,
} from "./use-notifications";
import { clearWidgets, useWidgets } from "./widgets/use-widgets";
import { useWhereIAm } from "./use-where-i-am";
import { isWide } from "./words";

/** The family home on phones and tablets. TVs have ../app instead. */

void SplashScreen.preventAutoHideAsync();

const HALF_HOUR = 30 * 60_000;
const STATUS_MS = 5 * 60_000;
const RETRY_MS = 30_000;
const ON_CALL_MS = 15_000;
/** Narrower screens have no room for the name beside the buttons. */
const NAME_WIDTH = 384;
/** From here, the chat and the board stand next to each other. */
const COLUMNS_WIDTH = 700;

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
  const [page, setPage] = useState<PageId>("home");
  const [part, setPart] = useState<Part>();
  const [asked, setAsked] = useState<{ kind: MessageKind }>();
  const [people, setPeople] = useState(false);
  const [menu, setMenu] = useState(false);
  const [onCall, setOnCall] = useState(false);
  const [preferences, change] = usePreferences();

  useEffect(() => {
    if (!preferences.keepScreenOn) return;
    void activateKeepAwakeAsync();
    return () => void deactivateKeepAwake();
  }, [preferences.keepScreenOn]);

  const open = useCallback<Open>((next, at) => {
    Keyboard.dismiss();
    setPage(next);
    setPart(at);
    // Someone who comes back to the family starts at the messages.
    setPeople(at === "people");
    if (at === "chat" || at === "board") {
      setAsked({ kind: at === "chat" ? "chat" : "notice" });
    }
  }, []);
  const openCall = () => open("call");
  const notifications = useNotifications(onSignedOut);
  // Going to another page would leave the call.
  const openFromOutside = useCallback<Open>(
    (...to) => {
      if (!onCall) open(...to);
    },
    [onCall, open],
  );
  useNotificationTaps(openFromOutside);
  useOnScreen(page === "call" ? ["call"] : []);

  // Back goes to Home first, and leaves only from there.
  useEffect(() => {
    if (page === "home") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (people) setPeople(false);
      else if (part === "name" || part === "addresses") open("profile");
      else if (page !== "settings") open("home");
      else if (part === "delete-account") open("settings", "privacy");
      else if (
        part === "display" ||
        part === "weather" ||
        part === "notifications" ||
        part === "widgets"
      )
        open("settings");
      else open("profile");
      return true;
    });
    return () => back.remove();
  }, [page, part, people, open]);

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
  const family = useFamily(onSignedOut);
  // Settings belong to the profile, which is where the bar shows them.
  const isOwn = page === "profile" || page === "settings";
  const barPage = isOwn ? "profile" : page;
  // A new one asks again.
  const [loadStatus, setLoadStatus] = useState(() => () => fetchStatus());
  const status = useRefreshed(
    page === "family" || isOwn || page === "call" ? loadStatus : null,
    STATUS_MS,
    onError,
  );
  const reloadStatus = () => setLoadStatus(() => () => fetchStatus());
  const nowCalling = useRefreshed(
    family.room?.me.joined && (page === "home" || page === "family")
      ? fetchOnCall
      : null,
    ON_CALL_MS,
    onError,
  ).data;
  const calling = nowCalling ?? [];
  const widgets = useWidgets({
    room: family.room,
    onCall: nowCalling,
    weather: preferences.weather ? weather.data : "off",
    place,
    isOwnPosition: !preferences.place && whereIAm.place !== null,
    open: openFromOutside,
  });
  const themes = useFamilyThemes(page === "themes", onError);
  const light = lightAt(useNow(), place);
  const look = themeLook(preferences.theme, themes, light);

  const signOut = async () => {
    // First, while the family home still knows whose phone this is.
    await stopNotifications();
    try {
      await endSession();
    } catch (error) {
      notifications.resume();
      throw error;
    }
    onSignedOut();
  };

  const isHome = page === "home";
  const chatting =
    page === "family" && family.room?.me.joined === true && !people;
  // The chat on a phone has its own header, which leaves room for messages.
  const hasHeader = !onCall && (wide || !chatting);
  const hasBar = !wide && !typing && !onCall;
  // The bar floats over a page, but the chat ends in somewhere to write.
  const foot =
    hasBar && !chatting ? barClearance(insets.bottom) : 28 + insets.bottom;
  const Tone = isHome ? DarkColours : Fragment;

  return (
    <LightContext value={light}>
      <FootContext value={foot}>
        <KeyboardAvoidingView
          behavior="padding"
          style={[styles.fill, { backgroundColor: colours.background }]}
        >
          {hasHeader && (
            <Tone>
              <Header
                page={barPage}
                wide={wide}
                nameless={width < NAME_WIDTH}
                clear={isHome}
                onOpen={open}
                onMenu={() => setMenu(true)}
              />
            </Tone>
          )}
          {isHome && (
            <HomeScreen
              wide={wide}
              preferences={preferences}
              look={look}
              room={family.room}
              problem={family.problem}
              place={place}
              whereIAm={whereIAm}
              weather={weather}
              onCall={calling}
              onOpenFamily={() => open("family")}
              onOpenCall={openCall}
            />
          )}
          <View
            style={[
              styles.fill,
              // A call goes to the edges, and keeps clear of them by itself.
              !onCall && {
                paddingTop: hasHeader ? 0 : insets.top,
                paddingRight: insets.right,
                paddingBottom: chatting && wide && !typing ? insets.bottom : 0,
                paddingLeft: insets.left,
              },
              isHome && styles.away,
            ]}
          >
            {/* It stays, so nobody loses what they were writing. */}
            <View style={[styles.fill, page !== "family" && styles.away]}>
              <FamilyScreen
                family={family}
                status={status}
                onCall={calling}
                shown={page === "family"}
                people={people}
                // A phone on its side has the width for both, but not the height.
                columns={width >= COLUMNS_WIDTH}
                clockFormat={preferences.clockFormat}
                asked={asked}
                notifications={notifications}
                onPeople={setPeople}
                onOpenCall={openCall}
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
                part={profilePart(part)}
                person={{ status, room: family.room }}
                place={place.name}
                change={family.change}
                onError={onError}
                onOpen={open}
                onNamed={reloadStatus}
              />
            )}
            {page === "settings" && (
              <SettingsScreen
                part={settingsPart(part)}
                person={{ status, room: family.room }}
                preferences={preferences}
                place={place}
                whereIAm={whereIAm}
                notifications={notifications}
                widgets={widgets}
                family={{ change: family.change, onRetry: reloadStatus }}
                onOpen={open}
                onChange={change}
                onSignOut={signOut}
              />
            )}
            {page === "search" && (
              <SearchScreen
                room={family.room}
                clockFormat={preferences.clockFormat}
                onOpen={open}
              />
            )}
          </View>
          {hasBar && (
            <Tone>
              <BottomBar page={barPage} inFlow={chatting} onOpen={open} />
            </Tone>
          )}
          {!onCall && <MineralStrip />}
          {menu && (
            <Tone>
              <Sidebar
                page={page}
                footer={<SignOutRow onSignOut={signOut} />}
                onOpen={open}
                onClose={() => setMenu(false)}
              />
            </Tone>
          )}
        </KeyboardAvoidingView>
      </FootContext>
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

  // A call ends with the app, but what the phone says of it can stay behind.
  useEffect(() => void hideCall().catch(report), []);

  const handleSignedOut = useCallback(() => {
    void stopNotifications();
    forgetPerson();
    clearWidgets();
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
      return (
        <View style={[styles.fill, { backgroundColor: colors.background }]} />
      );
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
  away: { display: "none" },
  stuck: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
});
