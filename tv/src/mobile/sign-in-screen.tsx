import { useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { APP_SIGNED_IN_URL } from "../../../lib/auth/app-sign-in";
import { samplePoll, sampleSignedIn, SAMPLE } from "../apple/sample";
import { HOME_ORIGIN } from "../home";
import { finishSignIn } from "./api";
import { Button, PageTitle, Words } from "./parts";
import { useColours } from "./look";
import {
  addressSafe,
  makeState,
  PROBLEMS,
  randomText,
  readAnswer,
  type Problem,
} from "./sign-in";
import { rememberFamily } from "./storage";

/** Null when the person closed the page themselves. */
async function signIn(): Promise<"signed_in" | Problem | null> {
  if (SAMPLE) {
    while (!sampleSignedIn()) samplePoll();
    return "signed_in";
  }
  const state = makeState(Crypto.getRandomBytes(32));
  const codeVerifier = randomText(Crypto.getRandomBytes(32));
  const challenge = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    codeVerifier,
    { encoding: Crypto.CryptoEncoding.BASE64 },
  );
  const query = new URLSearchParams({
    state,
    code_challenge: addressSafe(challenge),
  });
  const result = await WebBrowser.openAuthSessionAsync(
    `${HOME_ORIGIN}/api/auth/login?${query}`,
    APP_SIGNED_IN_URL,
    // Nothing is left in the browser for the next person on a shared iPad.
    // Android has no such choice, so there signing out clears it (./api).
    { preferEphemeralSession: true },
  );
  if (result.type !== "success") return null;
  const answer = readAnswer(result.url, state);
  if ("problem" in answer) return answer.problem;
  const { status, familyId } = await finishSignIn(answer.code, codeVerifier);
  if (status === "signed_in" && familyId) rememberFamily(familyId);
  return status;
}

/** Pages that everyone can read, on a sheet over the app. */
const openPublic = (path: string) =>
  void WebBrowser.openBrowserAsync(HOME_ORIGIN + path).catch(() => {});

export function SignInScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const colours = useColours();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const start = async () => {
    setBusy(true);
    setProblem(null);
    const outcome = await signIn().catch((): Problem => "unavailable");
    setBusy(false);
    if (outcome === "signed_in") onSignedIn();
    else setProblem(outcome);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colours.background }}
      contentContainerStyle={[
        styles.page,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
      ]}
    >
      <Image
        source={require("../../assets/icon.png")}
        style={styles.icon}
        accessibilityIgnoresInvertColors
      />
      <PageTitle>Bundu Family</PageTitle>
      {problem ? (
        <View accessibilityRole="alert" style={styles.words}>
          <Words bold style={styles.centre}>
            {PROBLEMS[problem].title}
          </Words>
          <Words style={styles.centre}>{PROBLEMS[problem].detail}</Words>
        </View>
      ) : (
        <Words style={[styles.words, styles.centre]}>
          Your family&apos;s messages, notices and calls, in one place. Sign in
          with the email address your family added.
        </Words>
      )}
      <Button disabled={busy} onPress={() => void start()} style={styles.start}>
        {busy ? "Signing in" : "Sign in"}
      </Button>
      <View style={styles.links}>
        <Button
          kind="outline"
          onPress={() => openPublic("/help/getting-started")}
        >
          Help
        </Button>
        <Button kind="outline" onPress={() => openPublic("/privacy")}>
          Privacy
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingHorizontal: 24,
  },
  icon: { width: 112, height: 112, borderRadius: 26 },
  words: { maxWidth: 420, gap: 4 },
  centre: { textAlign: "center" },
  start: { alignSelf: "center", minWidth: 240 },
  links: { flexDirection: "row", gap: 12 },
});
