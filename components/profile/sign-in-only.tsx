"use client";

import { SETTINGS_SECTIONS } from "@/components/settings/sections";
import { PageBody } from "@/components/layout/reading-page";
import { SignInSettings } from "./sign-in-settings";

/**
 * Inside the phone and tablet app, which has every other setting on screens of
 * its own, and only it can sign itself out.
 */
export function SignInOnly() {
  return (
    <main
      id="main-content"
      className="mzizi-page min-h-screen bg-background text-foreground"
    >
      <PageBody title="Your sign-in" className="space-y-10">
        {(["two-step", "passkeys"] as const).map((id) => (
          <section key={id} className="space-y-3.5">
            <h2 className="font-serif! text-[1.5em] font-semibold leading-tight">
              {SETTINGS_SECTIONS[id].title}
            </h2>
            <SignInSettings section={id} />
          </section>
        ))}
      </PageBody>
    </main>
  );
}
