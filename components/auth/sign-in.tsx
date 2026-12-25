"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SignInScreen } from "@/components/auth/sign-in-screen";
import { SignInFrame } from "@/components/auth/sign-in-frame";
import { BUTTON, LINK, RING } from "@/components/ui/styles";
import { rememberFamily } from "@/lib/auth/device-family";
import type { ScreenKind } from "@/lib/auth/screen-kind";
import { PROBLEMS, type SignInProblem } from "@/lib/auth/sign-in-problems";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { isTvApp } from "@/lib/signage/tv-app";
import { cn } from "@/lib/utils";

const WELCOME = {
  title: "Welcome home",
  detail: "Sign in with the email address your family added for you.",
  action: "Sign in",
};

const WIDE =
  "min-h-[3.25em] w-full text-[1.1em] focus-visible:ring-[max(4px,0.7vmin)]";

const subscribe = () => () => {};

/**
 * Phones, tablets and computers sign in on WorkOS's page and come back. Only a
 * TV shows a code, because nobody should type a password with a remote.
 */
export function SignIn({
  returnTo,
  screen,
  problem,
}: {
  returnTo: string;
  screen: ScreenKind;
  problem?: SignInProblem;
}) {
  // Null on the server and until the page is running, when nobody knows yet.
  const tvApp = useSyncExternalStore(subscribe, isTvApp, () => null);
  const [useCode, setUseCode] = useState(false);

  if (tvApp || useCode) return <SignInScreen returnTo={returnTo} />;
  // Probably the TV app: don't flash a button there that it can't use.
  if (tvApp === null && screen === "web-view") {
    return <main id="main-content" className="min-h-screen bg-page-auth" />;
  }

  const login = `/api/auth/login?from=${encodeURIComponent(returnTo)}`;
  return (
    <SignInCard
      login={login}
      problem={problem}
      onUseCode={screen === "tv-browser" ? () => setUseCode(true) : undefined}
    />
  );
}

function SignInCard({
  login,
  problem,
  onUseCode,
}: {
  login: string;
  problem?: SignInProblem;
  onUseCode?: () => void;
}) {
  const screenRef = useRef<HTMLElement>(null);
  const loginRef = useRef<HTMLAnchorElement>(null);
  const codeRef = useRef<HTMLButtonElement>(null);
  useRemoteNavigation(screenRef);
  // A remote needs somewhere to start, and the code is the easier way there.
  useEffect(() => {
    if (problem) loginRef.current?.focus();
    else codeRef.current?.focus();
  }, [problem]);

  const { title, detail, action } = problem ? PROBLEMS[problem] : WELCOME;
  return (
    <SignInFrame ref={screenRef}>
      <div role={problem && "alert"}>
        <h1 className="font-serif! text-balance text-[clamp(2rem,6vmin,5rem)] font-semibold leading-tight">
          {title}
        </h1>
        <p className="mt-[0.75em] text-pretty text-[1.1em] leading-relaxed">
          {detail}
        </p>
      </div>
      <div className="mt-[1.75em] grid gap-3">
        <a
          ref={loginRef}
          data-remote-row
          href={login}
          // On a TV the filled button is the one the remote starts on.
          className={cn(onUseCode ? BUTTON.outline : BUTTON.primary, WIDE)}
        >
          {action}
        </a>
        {onUseCode && (
          <button
            ref={codeRef}
            data-remote-row
            type="button"
            onClick={onUseCode}
            className={cn(BUTTON.primary, WIDE)}
          >
            Use my phone instead
          </button>
        )}
      </div>
      {!problem && (
        <p className="mt-[1.5em] text-pretty leading-relaxed text-muted-foreground">
          Not added yet? Ask a parent in the family to add your email address.
        </p>
      )}
      <p className="mt-[0.5em]">
        <a
          href="/help/getting-started"
          data-remote-row
          className={cn(LINK, RING, "inline-flex min-h-12 items-center")}
        >
          Need help signing in?
        </a>
      </p>
    </SignInFrame>
  );
}

/** The last step in the browser: note which family this is, then go there. */
export function SignedIn({
  familyId,
  returnTo,
  onReady = (path) => window.location.replace(path),
}: {
  familyId: string;
  returnTo: string;
  onReady?: (path: string) => void;
}) {
  useEffect(() => {
    rememberFamily(familyId);
    onReady(returnTo);
    // Once: the page is on its way out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-page-auth px-6 text-stone-50"
    >
      <p role="status" className="text-2xl">
        Opening your family home
      </p>
    </main>
  );
}
