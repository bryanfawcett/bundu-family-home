"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Trash, Upload } from "@/components/ui/icons";
import { ReadingPage } from "@/components/layout/reading-page";
import {
  familyThemeId,
  LIMITS,
  type SavedTheme,
} from "@/lib/family-themes/theme";
import {
  useFamilyThemes,
  useRefreshFamilyThemes,
} from "@/lib/hooks/use-family-themes";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { useSignageStore } from "@/lib/stores/signage-store";
import { ThemeCards } from "@/components/signage/theme-cards";
import { DEFAULT_THEME } from "@/lib/themes";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";

type Outcome =
  | { kind: "working" }
  | { kind: "refused"; problems: string[] }
  | { kind: "saved"; theme: SavedTheme; replaced: boolean; unused: string[] };

const NOT_REACHED =
  "The theme didn't arrive. Check your connection, then try again.";

async function send(file: File): Promise<Outcome> {
  // A phone on mobile data shouldn't send all of a zip that is too big.
  if (file.size > LIMITS.zipBytes) {
    const most = LIMITS.zipBytes / 1024 / 1024;
    return {
      kind: "refused",
      problems: [`The zip is too big. The most is ${most} MB.`],
    };
  }
  try {
    const response = await fetch("/api/themes", {
      method: "POST",
      headers: { "Content-Type": "application/zip" },
      body: file,
    });
    if (response.status === 401) {
      return {
        kind: "refused",
        problems: ["This device is signed out. Sign in, then try again."],
      };
    }
    const answer = await response.json();
    if (response.ok) {
      const { saved, replaced, unused } = answer;
      return { kind: "saved", theme: saved, replaced, unused };
    }
    return { kind: "refused", problems: answer.problems ?? [NOT_REACHED] };
  } catch {
    return { kind: "refused", problems: [NOT_REACHED] };
  }
}

export function ThemeManager() {
  const { data: themes, isError, refetch } = useFamilyThemes();
  const refresh = useRefreshFamilyThemes();
  const theme = useSignageStore((s) => s.theme);
  const setTheme = useSignageStore((s) => s.setTheme);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // The app has its own Themes page, and only that one changes its look.
  const phoneApp = usePhoneApp();

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setOutcome({ kind: "working" });
    const result = await send(file);
    setOutcome(result);
    if (result.kind === "saved") await refresh();
  };

  return (
    <ReadingPage
      title="Themes"
      className="space-y-5"
      intro={
        <p>
          {phoneApp
            ? "Add a theme here, or remove one. Close this page to choose how your Home looks."
            : "Choose how the family home looks on this screen. Your TV and other devices keep their own, in their settings."}
        </p>
      }
    >
      {!phoneApp && (
        <section aria-label="Choose a theme">
          <ThemeCards
            uploaded={themes ?? []}
            value={theme}
            onChange={setTheme}
          />
        </section>
      )}

      <SettingsCard
        title="Add your own"
        description="Add a theme you made, then choose it on any of your screens. Only your family can see it."
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={outcome?.kind === "working"}
            onClick={() => fileRef.current?.click()}
            className={BUTTON.primary}
          >
            <Upload className="h-5 w-5" aria-hidden="true" />
            {outcome?.kind === "working"
              ? "Checking your theme…"
              : "Choose a zip"}
          </button>
          <a href="/help/themes" className={BUTTON.outline}>
            How to make one
          </a>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".zip,application/zip"
          aria-label="Theme zip"
          hidden
          onChange={(event) => {
            const input = event.target;
            void upload(input.files?.[0]);
            // Lets someone fix the zip and choose the same name again.
            input.value = "";
          }}
        />
        <div role="status" className="empty:hidden">
          {outcome && outcome.kind !== "working" && (
            <Result outcome={outcome} />
          )}
        </div>
      </SettingsCard>

      <SettingsCard title="Themes you have">
        {isError ? (
          <div className="space-y-4">
            <p>Your themes can&apos;t be shown right now.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className={BUTTON.outline}
            >
              Try again
            </button>
          </div>
        ) : !themes ? (
          <p>Looking for your themes…</p>
        ) : themes.length === 0 ? (
          <p>None yet. The first one you add will show here.</p>
        ) : (
          <ul className="divide-y divide-border">
            {themes.map((saved) => (
              <ThemeRow key={saved.id} saved={saved} onRemoved={refresh} />
            ))}
          </ul>
        )}
      </SettingsCard>
    </ReadingPage>
  );
}

function Result({
  outcome,
}: {
  outcome: Exclude<Outcome, { kind: "working" }>;
}) {
  if (outcome.kind === "refused") {
    return (
      <div className="space-y-2 rounded-2xl border border-error-text bg-error-bg p-5 text-error-text">
        <p className="font-semibold">This theme can&apos;t be added yet.</p>
        <ul className="list-disc space-y-2 pl-6">
          {outcome.problems.map((problem) => (
            <li key={problem} className="break-words">
              {problem}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const { theme, replaced, unused } = outcome;
  return (
    <div className="space-y-2 rounded-2xl border border-success-text bg-success-bg p-5 text-success-text">
      <p className="font-semibold">
        {theme.theme.name} is {replaced ? "updated" : "ready"}.
      </p>
      <p>
        {replaced
          ? "Screens that show it change within half an hour, or as soon as you open their settings."
          : "It is with your other themes now, on every screen."}
      </p>
      {unused.length > 0 && (
        <p className="break-words">
          No layer uses these files, so they were left out:{" "}
          {unused.slice(0, 8).join(", ")}
          {unused.length > 8 && ` and ${unused.length - 8} more`}.
        </p>
      )}
    </div>
  );
}

function ThemeRow({
  saved: { id, theme },
  onRemoved,
}: {
  saved: SavedTheme;
  onRemoved: () => Promise<unknown>;
}) {
  const chosen = useSignageStore((s) => s.theme) === familyThemeId(id);
  const setTheme = useSignageStore((s) => s.setTheme);
  const phoneApp = usePhoneApp();
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const keepRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) keepRef.current?.focus();
  }, [asking]);

  const remove = async () => {
    setProblem("");
    const response = await fetch(`/api/themes/${id}`, {
      method: "DELETE",
    }).catch(() => null);
    if (!response?.ok) {
      setProblem("It couldn't be removed. Try again.");
      return;
    }
    if (chosen) setTheme(DEFAULT_THEME);
    await onRemoved();
  };

  return (
    <li className="space-y-4 py-5 first:pt-0 last:pb-0">
      <h3 className="break-words font-semibold">{theme.name}</h3>
      {asking ? (
        <div className="space-y-4">
          <p>
            Remove {theme.name} for the whole family? Its pictures are deleted,
            and this can&apos;t be undone.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              ref={keepRef}
              type="button"
              onClick={() => setAsking(false)}
              className={BUTTON.outline}
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              className={BUTTON.destructive}
            >
              Remove it
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {phoneApp ? null : chosen ? (
            <a href="/signage" className={BUTTON.primary}>
              <Check className="h-5 w-5" aria-hidden="true" />
              On this screen. See it
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setTheme(familyThemeId(id))}
              className={BUTTON.primary}
            >
              Use on this screen
            </button>
          )}
          <button
            type="button"
            aria-label={`Remove ${theme.name}`}
            onClick={() => setAsking(true)}
            className={BUTTON.outline}
          >
            <Trash className="h-5 w-5" aria-hidden="true" />
            Remove
          </button>
        </div>
      )}
      <div role="status" className="empty:hidden">
        {problem}
      </div>
    </li>
  );
}
