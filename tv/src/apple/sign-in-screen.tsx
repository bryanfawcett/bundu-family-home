import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import qrcode from "qrcode-generator";
import { colors } from "../colors";
import { pollSignIn, startSignIn, type SignInCode } from "./api";
import { waitForApproval, type Problem } from "./sign-in";
import { Message } from "./ui";
import { fonts, Text } from "./text";

const PROBLEMS: Record<Problem, { heading: string; detail: string }> = {
  expired: {
    heading: "This code has expired",
    detail: "Get a new code, then scan it with your phone.",
  },
  denied: {
    heading: "Sign-in was declined",
    detail: "Get a new code if you want to try again.",
  },
  no_family: {
    heading: "That account isn't in a family here",
    detail:
      "Ask the person who set up your family to add you, or sign in with another account.",
  },
  unavailable: {
    heading: "Sign-in isn't available right now",
    detail: "Check that this TV is online, then try again.",
  },
};

function QrCode({ value }: { value: string }) {
  const { size, path } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(value);
    code.make();
    const count = code.getModuleCount();
    let squares = "";
    for (let row = 0; row < count; row += 1) {
      for (let column = 0; column < count; column += 1) {
        if (code.isDark(row, column)) squares += `M${column} ${row}h1v1h-1z`;
      }
    }
    return { size: count, path: squares };
  }, [value]);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${size} ${size}`}>
      <Path d={path} fill="#000000" />
    </Svg>
  );
}

export function SignInScreen({ onSignedIn }: { onSignedIn: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState<SignInCode | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    // After this screen has gone, the wait never ends, so nothing follows it.
    const wait = (seconds: number) =>
      new Promise<void>((resolve) => {
        if (!stopped) timer = setTimeout(resolve, seconds * 1000);
      });

    async function signIn() {
      try {
        const next = await startSignIn();
        if (stopped) return;
        setCode(next);
        const outcome = await waitForApproval(next.interval, pollSignIn, wait);
        if (stopped) return;
        if (outcome === "signed_in") onSignedIn();
        else setProblem(outcome);
      } catch {
        if (!stopped) setProblem("unavailable");
      }
    }
    void signIn();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [attempt, onSignedIn]);

  if (problem) {
    return (
      <Message
        {...PROBLEMS[problem]}
        action={problem === "unavailable" ? "Try again" : "Get a new code"}
        onPress={() => {
          setCode(null);
          setProblem(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View
        style={styles.qr}
        accessible
        accessibilityLabel="Sign-in link for your phone"
      >
        {code && <QrCode value={code.verificationUriComplete} />}
      </View>
      <View style={styles.steps}>
        <Text style={styles.heading}>Sign in to your family home</Text>
        <Text style={styles.step}>
          1. Scan the code with your phone
          {code &&
            `, or go to ${code.verificationUri.replace(/^https:\/\//, "")}`}
          .
        </Text>
        <Text style={styles.step}>
          2. Sign in there with your family account.
        </Text>
        <Text style={styles.step}>
          3. Submit this code when your phone asks for it:
        </Text>
        <Text style={styles.code}>
          {code ? code.userCode : "Getting a code"}
        </Text>
        <Text style={styles.step}>This screen then opens on its own.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 90,
    paddingHorizontal: 80,
    backgroundColor: colors.background,
  },
  qr: {
    width: 560,
    height: 560,
    padding: 34,
    borderRadius: 24,
    backgroundColor: "#ffffff",
  },
  steps: { width: 960, gap: 26 },
  heading: { color: colors.text, fontSize: 68, fontFamily: fonts.semibold },
  step: { color: colors.text, fontSize: 36 },
  code: {
    color: colors.text,
    fontFamily: fonts.code,
    fontSize: 92,
    letterSpacing: 4,
  },
});
