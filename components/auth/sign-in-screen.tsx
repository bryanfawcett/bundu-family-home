"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { SignInFrame } from "@/components/auth/sign-in-frame";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { rememberFamily } from "@/lib/auth/device-family";
import { tellTvAppReady } from "@/lib/signage/tv-app";

interface SignInCode {
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  interval: number;
}

type Problem = "expired" | "denied" | "no_family" | "unavailable";

const PROBLEMS: Record<Problem, { title: string; detail: string }> = {
  expired: {
    title: "This code has expired",
    detail: "Get a new code, then scan it with your phone.",
  },
  denied: {
    title: "Sign-in was declined",
    detail: "Get a new code if you want to try again.",
  },
  no_family: {
    title: "That account isn't in a family here",
    detail:
      "Ask the person who set up your family to add you, or sign in with another account.",
  },
  unavailable: {
    title: "Sign-in isn't available right now",
    detail: "Check that this device is online, then try again.",
  },
};

// Sized from the screen: a TV may report 1920 or only 960 pixels across, and
// both have to be readable from the sofa without scrolling.
const BODY = "text-[clamp(1.125rem,3.4vmin,3rem)] leading-normal";

/** How often a failed check may repeat before the screen gives up. */
const MAX_FAILURES = 5;

const post = (url: string, signal: AbortSignal) =>
  fetch(url, { method: "POST", cache: "no-store", signal });

function wait(seconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, seconds * 1000);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });
}

/** Waits for the person to approve this device on their phone. */
async function waitForApproval(
  interval: number,
  signal: AbortSignal,
): Promise<{ familyId: string } | { problem: Problem }> {
  let failures = 0;
  for (;;) {
    await wait(interval, signal);
    let result: { status?: string; familyId?: string };
    try {
      const response = await post("/api/auth/device/poll", signal);
      if (!response.ok) throw new Error(`Sign-in check: ${response.status}`);
      result = await response.json();
      failures = 0;
    } catch (error) {
      if (signal.aborted) throw error;
      failures += 1;
      if (failures >= MAX_FAILURES) return { problem: "unavailable" };
      interval += 5;
      continue;
    }
    switch (result.status) {
      case "signed_in":
        return { familyId: result.familyId ?? "" };
      case "expired":
      case "denied":
      case "no_family":
        return { problem: result.status };
      case "slow_down":
        interval += 5;
    }
  }
}

/** For TVs: a code to approve on a phone, because a remote can't type. */
export function SignInScreen({
  returnTo,
  onSignedIn = (path) => window.location.replace(path),
}: {
  returnTo: string;
  onSignedIn?: (path: string) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState<SignInCode | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function signIn() {
      try {
        const response = await post("/api/auth/device", signal);
        if (!response.ok) throw new Error(`Sign-in: ${response.status}`);
        const next: SignInCode = await response.json();
        if (signal.aborted) return;
        setCode(next);
        const outcome = await waitForApproval(next.interval, signal);
        if (signal.aborted) return;
        if ("problem" in outcome) {
          setProblem(outcome.problem);
          return;
        }
        rememberFamily(outcome.familyId);
        onSignedIn(returnTo);
      } catch {
        if (!signal.aborted) setProblem("unavailable");
      }
    }

    void signIn();
    return () => controller.abort();
    // A new attempt is the only reason to ask for another code.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    if (code) tellTvAppReady();
  }, [code]);

  const retry = () => {
    setCode(null);
    setProblem(null);
    setAttempt((n) => n + 1);
  };

  if (problem) {
    return (
      <ProblemScreen
        {...PROBLEMS[problem]}
        actions={[
          {
            label: problem === "unavailable" ? "Try again" : "Get a new code",
            onSelect: retry,
          },
        ]}
      />
    );
  }

  return (
    <SignInFrame wide>
      <div className="grid items-center gap-[5vmin] landscape:grid-cols-[1fr_auto]">
        <div>
          <h1 className="font-serif! text-[clamp(1.75rem,6.4vmin,6rem)] font-semibold leading-tight">
            Sign in to Bundu Family
          </h1>
          <ol
            className={`mt-[3vmin] list-decimal space-y-[2vmin] pl-[1.5em] ${BODY}`}
          >
            <li>
              Scan the code with your phone
              {code && (
                <>
                  , or go to{" "}
                  <strong className="[overflow-wrap:anywhere]">
                    {code.verificationUri.replace(/^https:\/\//, "")}
                  </strong>
                </>
              )}
              .
            </li>
            <li>Sign in there with your family account.</li>
            <li>
              Submit this code when your phone asks for it:
              <output
                aria-live="polite"
                className="block min-h-[1.25em] whitespace-nowrap font-mono text-[clamp(2.25rem,9vmin,8rem)] font-semibold leading-tight tracking-wider text-primary"
              >
                {code ? code.userCode : "Getting a code"}
              </output>
            </li>
          </ol>
          <p className={`mt-[2vmin] ${BODY}`}>
            This screen then opens on its own.
          </p>
        </div>
        <div className="order-first aspect-square w-[46vmin] justify-self-center rounded-[2vmin] border border-border bg-white p-[3vmin] landscape:order-last">
          {code && (
            <QRCodeSVG
              value={code.verificationUriComplete}
              title="Sign-in link for your phone"
              className="h-full w-full"
            />
          )}
        </div>
      </div>
    </SignInFrame>
  );
}
