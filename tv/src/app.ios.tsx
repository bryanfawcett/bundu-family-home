import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import * as SplashScreen from "expo-splash-screen";
import { lightAt } from "../../lib/signage/daylight";
import {
  fetchNews,
  fetchPlace,
  fetchWeather,
  signOut,
  SignedOutError,
} from "./apple/api";
import { forgetSealed, sealedChat } from "./seal";
import { Display } from "./apple/display";
import { LightContext } from "./apple/light";
import { MotionContext } from "./apple/motion";
import type { Place } from "./apple/preferences";
import { ScreenSaver } from "./apple/screen-saver";
import { SettingsScreen, type SettingsSection } from "./apple/settings-screen";
import { SignInScreen } from "./apple/sign-in-screen";
import { Message } from "./apple/ui";
import { themeLook } from "./apple/theme-look";
import { useFamilyRoom } from "./apple/use-family-room";
import { useFamilyThemes } from "./apple/use-family-themes";
import { useNow } from "./apple/use-now";
import { usePreferences } from "./apple/use-preferences";
import { useRefreshed } from "./apple/use-refreshed";
import { useBack, useKeepAwake, useScreenSaver } from "./apple/use-remote";
import { colors } from "./colors";

void SplashScreen.preventAutoHideAsync();

const HALF_HOUR = 30 * 60_000;
const RETRY_MS = 30_000;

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

/** The family home, for a TV that has signed in. */
function Home({ here, onSignedOut }: { here: Place; onSignedOut: () => void }) {
  const [preferences, change] = usePreferences();
  const [settings, setSettings] = useState<SettingsSection | null>(null);
  const saver = useScreenSaver(preferences.screenSaver);
  useKeepAwake(preferences.keepScreenOn || saver.holdsScreen);
  useBack(saver.showing ? saver.wake : null);

  const onError = useCallback(
    (error: unknown) => {
      if (error instanceof SignedOutError) onSignedOut();
    },
    [onSignedOut],
  );
  // Asking again also renews the sign-in, however long the TV stays on.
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
  const room = useFamilyRoom(preferences.messages, onError);
  const themes = useFamilyThemes(settings !== null, onError);
  const light = lightAt(useNow(), place);
  const look = themeLook(
    // The plain look has no scenery, so its screen saver borrows the savanna.
    saver.showing && preferences.theme === "mzizi"
      ? "african-christmas"
      : preferences.theme,
    themes,
    light,
  );
  const data = {
    place,
    weather: weather.data,
    weatherFailed: weather.failed,
    headlines: news.data ?? [],
    room,
  };

  if (saver.showing) {
    return (
      <LightContext value={light}>
        <ScreenSaver
          preferences={preferences}
          look={look}
          data={data}
          onWake={saver.wake}
        />
      </LightContext>
    );
  }
  return (
    <LightContext value={light}>
      {settings ? (
        <SettingsScreen
          preferences={preferences}
          themes={themes}
          place={place}
          first={settings}
          onChange={change}
          onClose={() => setSettings(null)}
          onSignOut={() => signOut().then(onSignedOut)}
          onAskAgain={
            room?.seal?.isOut
              ? async () => (await sealedChat()).askAgain()
              : undefined
          }
        />
      ) : (
        <Display
          preferences={preferences}
          look={look}
          data={data}
          onOpenSettings={setSettings}
        />
      )}
    </LightContext>
  );
}

type Session =
  | { status: "checking" | "signed-out" | "unreachable" }
  | { status: "signed-in"; here: Place };

export default function App() {
  const [session, setSession] = useState<Session>({ status: "checking" });
  const reducedMotion = useReducedMotion();

  const check = useCallback(async () => {
    try {
      setSession({ status: "signed-in", here: await fetchPlace() });
    } catch (error) {
      setSession({
        status: error instanceof SignedOutError ? "signed-out" : "unreachable",
      });
    }
  }, []);
  const handleSignedOut = useCallback(() => {
    void forgetSealed().catch(() => {});
    setSession({ status: "signed-out" });
  }, []);

  useEffect(() => {
    if (session.status === "checking") void check();
    else SplashScreen.hide();
    if (session.status !== "unreachable") return;
    const timer = setInterval(check, RETRY_MS);
    return () => clearInterval(timer);
  }, [session.status, check]);

  switch (session.status) {
    case "checking":
      return <View style={{ flex: 1, backgroundColor: colors.background }} />;
    case "signed-out":
      return <SignInScreen onSignedIn={check} />;
    case "unreachable":
      return (
        <Message
          heading="Your family home can't be reached"
          detail="Check that this TV is online. It keeps trying on its own."
          action="Try again"
          onPress={check}
        />
      );
    case "signed-in":
      return (
        <MotionContext.Provider value={!reducedMotion}>
          <Home here={session.here} onSignedOut={handleSignedOut} />
        </MotionContext.Provider>
      );
  }
}
