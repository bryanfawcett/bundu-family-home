"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { SignedInAs, SignOutRow } from "@/components/settings/account-parts";
import {
  browserGroups,
  PROFILE_PATH,
  type ProfileSection,
  type SignInSection,
} from "@/components/settings/sections";
import type { AccountSecurity, Refusal } from "@/lib/auth/account-security";
import { MziziSectionsPage } from "@/components/ui/mzizi-sections-page";
import { BUTTON, INPUT, SettingsCard } from "@/components/ui/settings-parts";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { NameForm } from "./name-form";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { cn } from "@/lib/utils";

const PROBLEMS: Record<Refusal | "unreachable" | "signed-out", string> = {
  confirm: "Confirm it's you first.",
  "wrong-code": "That code isn't right. Check it and try again.",
  "old-code": "That code has run out. Ask for a new one.",
  "too-many-tries": "Too many tries. Ask for a new code.",
  "too-many-emails": "Too many codes were sent today. Try again tomorrow.",
  "already-done": "That was already done. Here is how things are now.",
  unreachable: "That didn't work. Check your connection, then try again.",
  "signed-out": "This device is signed out. Sign in, then try again.",
};

type Action =
  | { action: "send-code" }
  | { action: "check-code"; challengeId: string; code: string }
  | { action: "start-two-factor" }
  | { action: "finish-two-factor"; challengeId: string; code: string }
  | { action: "stop-two-factor" }
  | { action: "remove-passkey"; passkeyId: string };

type Answer = { ok: true; challengeId: string; secret: string; uri: string };
type Outcome = Answer | { ok: false; reason: keyof typeof PROBLEMS };

async function send(action: Action): Promise<Outcome> {
  try {
    const response = await fetch("/api/security", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action),
    });
    if (response.status === 401) return { ok: false, reason: "signed-out" };
    if (!response.ok && response.status !== 409) {
      return { ok: false, reason: "unreachable" };
    }
    return await response.json();
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

async function load(): Promise<AccountSecurity> {
  const response = await fetch("/api/security");
  if (!response.ok) throw new Error(`Security returned ${response.status}`);
  return response.json();
}

const day = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

/** What the page is in the middle of, besides showing how things are. */
type Step =
  | { kind: "ask"; action: Action; title: string; warning: string; yes: string }
  | { kind: "confirm"; challengeId: string; then: Action }
  | { kind: "scan"; challengeId: string; secret: string; uri: string };

const DESCRIPTIONS: Record<ProfileSection, string> = {
  name: "What your family and your other Mukoko apps call you.",
  "two-step": "A second check when you sign in.",
  passkeys: "Signing in with your face, fingerprint or device PIN.",
};

const onHashChange = (changed: () => void) => {
  window.addEventListener("hashchange", changed);
  return () => window.removeEventListener("hashchange", changed);
};

let named = "";
/** Other addresses, such as "Skip to content", leave the section as it is. */
function sectionInAddress() {
  const hash = window.location.hash.slice(1);
  if (!hash || Object.hasOwn(DESCRIPTIONS, hash)) named = hash;
  return named;
}

/** The address names the section, so links to one and Back both work. */
export function ProfilePage() {
  const asked = useSyncExternalStore(onHashChange, sectionInAddress, () => "");
  // The app has the rest on its own Profile, and only it can sign itself out.
  const phoneApp = usePhoneApp();
  // A phone shows the list until someone picks from it.
  const open = asked !== "";
  const section = open ? (asked as ProfileSection) : "name";

  const headingRef = useRef<HTMLHeadingElement>(null);
  const shown = useRef(asked);
  useEffect(() => {
    // Someone who can't see the page hears that the section changed.
    if (shown.current !== asked) headingRef.current?.focus();
    shown.current = asked;
  }, [asked]);

  return (
    <main id="main-content" className="mzizi-page bg-background">
      <MziziSectionsPage
        header={!phoneApp && <AppHeader />}
        title="Profile"
        lead={<SignedInAs />}
        groups={browserGroups(phoneApp ? "phone-app" : "profile")}
        active={section}
        open={open}
        back={{ label: "Profile", href: `${PROFILE_PATH}#` }}
        close={phoneApp ? undefined : { href: DISPLAY_PATH }}
        footer={!phoneApp && <SignOutRow />}
        description={DESCRIPTIONS[section]}
        headingRef={headingRef}
      >
        {/* Leaving a section drops whatever was half done in it. */}
        {section === "name" ? (
          <NameSettings />
        ) : (
          <SignInSettings key={section} section={section} />
        )}
      </MziziSectionsPage>
      <AppNav />
    </main>
  );
}

function NameSettings() {
  const [saved, setSaved] = useState(false);
  return (
    <>
      <div role="status" className="empty:hidden">
        {saved && (
          <p className="rounded-2xl border border-success-text bg-success-bg p-5 font-semibold text-success-text">
            Saved. Your family and your other Mukoko apps now use this name.
          </p>
        )}
      </div>
      <SettingsCard title="Your name">
        <NameForm button="Save" onSaved={() => setSaved(true)} />
      </SettingsCard>
    </>
  );
}

function SignInSettings({ section }: { section: SignInSection }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["account-security"],
    queryFn: load,
  });
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");

  const show = (next: Step | null) => {
    setProblem("");
    setDone("");
    setStep(next);
  };

  /** Emails a code, and remembers what to do once it is typed in. */
  const confirmFirst = async (then: Action) => {
    const sent = await send({ action: "send-code" });
    if (sent.ok) {
      show({ kind: "confirm", challengeId: sent.challengeId, then });
    } else {
      setProblem(PROBLEMS[sent.reason]);
    }
  };

  const perform = async (action: Action) => {
    const outcome = await send(action);
    if (!outcome.ok) {
      if (outcome.reason === "confirm") {
        // Finishing needs the new code that a fresh start would show.
        await confirmFirst(
          action.action === "finish-two-factor"
            ? { action: "start-two-factor" }
            : action,
        );
        return;
      }
      if (outcome.reason === "already-done") {
        show(null);
        await refetch();
      }
      setProblem(PROBLEMS[outcome.reason]);
      return;
    }
    if (action.action === "start-two-factor") {
      show({ kind: "scan", ...outcome });
      return;
    }
    show(null);
    setDone(
      action.action === "finish-two-factor"
        ? "Two-step sign-in is on."
        : action.action === "stop-two-factor"
          ? "Two-step sign-in is off."
          : "The passkey is removed.",
    );
    await refetch();
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem("");
    await work();
    setBusy(false);
  };

  const enterEmailCode = async (
    { challengeId, then }: Extract<Step, { kind: "confirm" }>,
    code: string,
  ) => {
    const checked = await send({ action: "check-code", challengeId, code });
    if (checked.ok) await perform(then);
    else setProblem(PROBLEMS[checked.reason]);
  };

  return (
    <>
      <div role="status" className="empty:hidden">
        {done && (
          <p className="rounded-2xl border border-success-text bg-success-bg p-5 font-semibold text-success-text">
            {done}
          </p>
        )}
        {problem && (
          <p className="rounded-2xl border border-error-text bg-error-bg p-5 font-semibold text-error-text">
            {problem}
          </p>
        )}
      </div>

      {step?.kind === "ask" ? (
        <SettingsCard key="ask" takesFocus title={step.title}>
          <p>{step.warning}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => show(null)}
              className={BUTTON.outline}
            >
              Keep it
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => perform(step.action))}
              className={BUTTON.destructive}
            >
              {step.yes}
            </button>
          </div>
        </SettingsCard>
      ) : step?.kind === "confirm" ? (
        <SettingsCard
          key={step.challengeId}
          takesFocus
          title="Confirm it's you"
        >
          <p className="break-words">
            We sent a code to {data?.email}. Type it here.
          </p>
          <CodeForm
            busy={busy}
            onCancel={() => show(null)}
            onCode={(code) => void run(() => enterEmailCode(step, code))}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => confirmFirst(step.then))}
            className={BUTTON.outline}
          >
            Send a new code
          </button>
        </SettingsCard>
      ) : step?.kind === "scan" ? (
        <SettingsCard
          key="scan"
          takesFocus
          title="Connect your authenticator app"
        >
          <ol className="list-decimal space-y-4 pl-6">
            <li>
              Open an authenticator app on your phone, such as Google
              Authenticator or 1Password.
            </li>
            <li className="space-y-4">
              <p>Add an account by scanning this:</p>
              <QRCodeSVG
                value={step.uri}
                size={200}
                marginSize={4}
                title="QR code for your authenticator app"
              />
              <p>
                Is the app on this device?{" "}
                <a
                  href={step.uri}
                  className="font-semibold text-primary underline"
                >
                  Open it
                </a>
                , or type in this key:
              </p>
              <p className="break-all font-mono">{step.secret}</p>
            </li>
            <li>Type the 6 numbers the app shows.</li>
          </ol>
          <CodeForm
            busy={busy}
            onCancel={() => show(null)}
            onCode={(code) =>
              void run(() =>
                perform({
                  action: "finish-two-factor",
                  challengeId: step.challengeId,
                  code,
                }),
              )
            }
          />
        </SettingsCard>
      ) : isError ? (
        <div className="space-y-4">
          <p>Your sign-in details can&apos;t be shown right now.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className={BUTTON.outline}
          >
            Try again
          </button>
        </div>
      ) : !data ? (
        <p>Looking up how you sign in…</p>
      ) : (
        <>
          {section === "two-step" ? (
            <SettingsCard
              title={`Two-step sign-in is ${data.twoFactor.on ? "on" : "off"}`}
              description={
                data.twoFactor.on
                  ? "When you sign in, we also ask for the 6 numbers from your authenticator app."
                  : "Turn it on to also need a code from an app on your phone when you sign in. You don't have to."
              }
            >
              {data.twoFactor.on ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    show({
                      kind: "ask",
                      action: { action: "stop-two-factor" },
                      title: "Turn off two-step sign-in?",
                      warning:
                        "Signing in will need only the code we email you. To move to a new phone, turn it off, then on again.",
                      yes: "Turn it off",
                    })
                  }
                  className={BUTTON.outline}
                >
                  Turn off
                </button>
              ) : data.twoFactor.available ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() => perform({ action: "start-two-factor" }))
                  }
                  className={BUTTON.primary}
                >
                  Turn on
                </button>
              ) : null}
            </SettingsCard>
          ) : (
            <SettingsCard
              title={
                data.passkeys.length === 0
                  ? "You have no passkeys"
                  : "Your passkeys"
              }
              description={
                data.passkeys.length === 0
                  ? "If the sign-in page asks for one, choose the emailed code instead."
                  : "If you don't recognise one, remove it."
              }
            >
              {data.passkeys.length > 0 && (
                <ul className="space-y-4">
                  {data.passkeys.map(({ id, createdAt, lastUsedAt }) => {
                    const added = day.format(new Date(createdAt));
                    return (
                      <li
                        key={id}
                        className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
                      >
                        <span>
                          Added {added}.{" "}
                          {lastUsedAt
                            ? `Last used ${day.format(new Date(lastUsedAt))}.`
                            : "Never used."}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Remove the passkey added ${added}`}
                          onClick={() =>
                            show({
                              kind: "ask",
                              action: {
                                action: "remove-passkey",
                                passkeyId: id,
                              },
                              title: "Remove this passkey?",
                              warning: `It was added ${added}. You can still sign in with a code we email you.`,
                              yes: "Remove it",
                            })
                          }
                          className={BUTTON.outline}
                        >
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </SettingsCard>
          )}
          <p className="text-muted-foreground">
            Only you can see and change this. It also applies wherever else you
            use this account, such as Mukoko.
          </p>
        </>
      )}
    </>
  );
}

function CodeForm({
  busy,
  onCode,
  onCancel,
}: {
  busy: boolean;
  onCode: (code: string) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onCode(code);
      }}
    >
      <label className="block space-y-2">
        <span className="font-semibold">Code</span>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value)}
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          className={cn(INPUT, "block w-full max-w-xs text-xl")}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={BUTTON.primary}>
          {busy ? "Checking…" : "Continue"}
        </button>
        <button type="button" onClick={onCancel} className={BUTTON.outline}>
          Cancel
        </button>
      </div>
    </form>
  );
}
