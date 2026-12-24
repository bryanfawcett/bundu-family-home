"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Trash2, Upload } from "lucide-react";
import { BackToDisplay } from "@/components/layout/back-to-display";
import {
  familyThemeId,
  LIMITS,
  type SavedTheme,
} from "@/lib/family-themes/theme";
import {
  useFamilyThemes,
  useRefreshFamilyThemes,
} from "@/lib/hooks/use-family-themes";
import { useSignageStore } from "@/lib/stores/signage-store";
import { ThemeCards } from "@/components/signage/theme-cards";
import { DEFAULT_THEME } from "@/lib/themes";
import { cn } from "@/lib/utils";

const FOCUS =
  "outline-none focus-visible:ring-4 focus-visible:ring-tanzanite focus-visible:ring-offset-2";
const PILL = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-base font-semibold disabled:opacity-60 ${FOCUS}`;
const DARK = "bg-tanzanite text-stone-50 hover:bg-purple-700";
const LIGHT =
  "border border-stone-500 bg-white text-stone-950 hover:bg-stone-100";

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

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setOutcome({ kind: "working" });
    const result = await send(file);
    setOutcome(result);
    if (result.kind === "saved") await refresh();
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-950">
      <BackToDisplay inBrowser />
      <main
        id="main-content"
        className="mx-auto max-w-2xl space-y-10 px-6 pb-40 pt-12 text-lg leading-relaxed"
      >
        <header className="space-y-4">
          <h1 className="text-4xl font-semibold leading-tight">Themes</h1>
          <p>
            Choose how the family home looks on this screen. Your TV and other
            devices keep their own, in their settings.
          </p>
        </header>

        <section aria-label="Choose a theme" className="mzizi-page">
          <ThemeCards
            uploaded={themes ?? []}
            value={theme}
            onChange={setTheme}
          />
        </section>

        <section aria-labelledby="add" className="space-y-4">
          <h2 id="add" className="text-2xl font-semibold">
            Add your own
          </h2>
          <p>
            Add a theme you made, then choose it on any of your screens. Only
            your family can see it.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={outcome?.kind === "working"}
              onClick={() => fileRef.current?.click()}
              className={cn(PILL, DARK)}
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
              {outcome?.kind === "working"
                ? "Checking your theme…"
                : "Choose a zip"}
            </button>
            <a href="/help/themes" className={cn(PILL, LIGHT)}>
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
          <div role="status">
            {outcome && outcome.kind !== "working" && (
              <Result outcome={outcome} />
            )}
          </div>
        </section>

        <section aria-labelledby="yours" className="space-y-4">
          <h2 id="yours" className="text-2xl font-semibold">
            Themes you have
          </h2>
          {isError ? (
            <div className="space-y-4">
              <p>Your themes can&apos;t be shown right now.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className={cn(PILL, LIGHT)}
              >
                Try again
              </button>
            </div>
          ) : !themes ? (
            <p>Looking for your themes…</p>
          ) : themes.length === 0 ? (
            <p>None yet. The first one you add will show here.</p>
          ) : (
            <ul className="space-y-4">
              {themes.map((saved) => (
                <ThemeRow key={saved.id} saved={saved} onRemoved={refresh} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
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
          : "Use it here, or choose it in settings on any other screen."}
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
    <li className="space-y-4 rounded-2xl border border-stone-300 bg-white p-5">
      <h3 className="break-words text-xl font-semibold">{theme.name}</h3>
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
              className={cn(PILL, LIGHT)}
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={() => void remove()}
              className={cn(PILL, "bg-error-text text-stone-50")}
            >
              Remove it
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {chosen ? (
            <a href="/signage" className={cn(PILL, DARK)}>
              <Check className="h-5 w-5" aria-hidden="true" />
              On this screen. See it
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setTheme(familyThemeId(id))}
              className={cn(PILL, DARK)}
            >
              Use on this screen
            </button>
          )}
          <button
            type="button"
            aria-label={`Remove ${theme.name}`}
            onClick={() => setAsking(true)}
            className={cn(PILL, LIGHT)}
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            Remove
          </button>
        </div>
      )}
      <div role="status">{problem}</div>
    </li>
  );
}
