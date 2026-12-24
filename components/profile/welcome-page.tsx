"use client";

import { ReadingPage } from "@/components/layout/reading-page";
import { BUTTON, SettingsCard } from "@/components/ui/settings-parts";
import { NameForm } from "./name-form";

/** Shown after signing in to someone whose account has no name yet. */
export function WelcomePage({ next }: { next: string }) {
  return (
    <ReadingPage
      title="Welcome"
      intro={
        <p>
          What is your name? Your family sees it beside what you write, and your
          other Mukoko apps use it too.
        </p>
      }
    >
      <SettingsCard title="Your name">
        <NameForm
          button="Save and continue"
          onSaved={() => window.location.assign(next)}
        />
      </SettingsCard>
      <a href={next} className={BUTTON.outline}>
        Not now
      </a>
    </ReadingPage>
  );
}
