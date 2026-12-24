"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SignInScreen } from "@/components/auth/sign-in-screen";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { rememberFamily } from "@/lib/auth/device-family";
import type { ScreenKind } from "@/lib/auth/screen-kind";
import { PROBLEMS, type SignInProblem } from "@/lib/auth/sign-in-problems";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { isTvApp } from "@/lib/signage/tv-app";

const BUTTON =
  "inline-flex min-h-[max(3.5rem,8vmin)] w-full items-center justify-center rounded-full px-8 text-[clamp(1.25rem,3.4vmin,3rem)] font-semibold outline-none focus-visible:ring-4 focus-visible:ring-purple-300 focus-visible:ring-offset-4 focus-visible:ring-offset-page-auth";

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
  if (problem) {
    const { title, detail, action } = PROBLEMS[problem];
    return (
      <ProblemScreen
        title={title}
        detail={detail}
        actions={[{ label: action, href: login }]}
      />
    );
  }
  return (
    <SignInButton
      login={login}
      onUseCode={screen === "tv-browser" ? () => setUseCode(true) : undefined}
    />
  );
}

function SignInButton({
  login,
  onUseCode,
}: {
  login: string;
  onUseCode?: () => void;
}) {
  const screenRef = useRef<HTMLElement>(null);
  const codeRef = useRef<HTMLButtonElement>(null);
  useRemoteNavigation(screenRef);
  // A remote needs somewhere to start, and the code is the easier way there.
  useEffect(() => codeRef.current?.focus(), []);

  return (
    <main
      id="main-content"
      ref={screenRef}
      className="flex min-h-screen items-center justify-center bg-page-auth px-6 py-10 text-stone-50"
    >
      <div className="w-full max-w-[max(28rem,75vmin)] text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static icon, already sized */}
        <img
          src="/icon-512.png"
          alt=""
          width={512}
          height={512}
          className="mx-auto size-[max(7rem,18vmin)] rounded-[22%]"
        />
        <h1 className="mt-8 text-balance text-[clamp(2.25rem,7vmin,6rem)] leading-tight">
          Sign in to your family home
        </h1>
        <p className="mt-4 text-balance text-[clamp(1.25rem,3.4vmin,3rem)] leading-normal">
          Use the email address your family added for you.
        </p>
        <div className="mt-10 grid gap-4">
          <a
            data-remote-row
            href={login}
            className={`${BUTTON} bg-stone-50 text-stone-950`}
          >
            Sign in
          </a>
          {onUseCode && (
            <button
              ref={codeRef}
              data-remote-row
              type="button"
              onClick={onUseCode}
              className={`${BUTTON} border-2 border-stone-50 text-stone-50`}
            >
              Use my phone instead
            </button>
          )}
        </div>
        <p className="mt-8 text-[clamp(1.125rem,3vmin,2.5rem)]">
          <a
            href="/help/getting-started"
            data-remote-row
            className="inline-flex min-h-12 items-center underline underline-offset-4 outline-none focus-visible:ring-4 focus-visible:ring-purple-300"
          >
            Need help signing in?
          </a>
        </p>
      </div>
    </main>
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
