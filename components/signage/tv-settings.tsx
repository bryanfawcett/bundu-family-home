"use client";

import { useEffect, useRef, useState } from "react";
import { SignOutRow } from "@/components/settings/account-parts";
import {
  DisplaySettings,
  ThemeSettings,
} from "@/components/settings/screen-settings";
import { TV_SECTIONS, type TvSection } from "@/components/settings/sections";
import { ShieldCheck, TrendingUp } from "@/components/ui/icons";
import { MziziSectionsPage } from "@/components/ui/mzizi-sections-page";
import {
  SettingsCard,
  SettingsLinkRow,
  SettingsRows,
} from "@/components/ui/settings-parts";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { WeatherSettings } from "./weather-settings";

/** Under the heading of the section. A TV has no files or keyboard to use. */
const DESCRIPTIONS: Partial<Record<TvSection, string>> = {
  theme:
    "Changes how the family home looks on this TV. To add your own, open home.bundu.family/themes on a phone or computer.",
  account:
    "To change how you sign in, open home.bundu.family/settings on a phone or computer.",
};

/** Settings on a TV, over the display. A browser has them on a page. */
export function TvSettings({
  onClose,
  first,
  scale,
}: {
  onClose: () => void;
  /** The one to start on. */
  first: TvSection;
  scale?: number;
}) {
  const [section, setSection] = useState(first);
  const pageRef = useRef<HTMLDivElement>(null);
  useRemoteNavigation(pageRef);

  useEffect(() => {
    pageRef.current
      ?.querySelector<HTMLElement>("[data-remote-column] [aria-current]")
      ?.focus();
  }, []);

  return (
    <div
      ref={pageRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      // A bright page would light up a dark living room.
      data-mode="dark"
      className="mzizi-page pointer-events-auto absolute inset-0 z-50 overflow-y-auto bg-background"
    >
      <MziziSectionsPage
        title="Settings"
        titleId="settings-title"
        sections={TV_SECTIONS}
        active={section}
        onSectionChange={setSection}
        onClose={onClose}
        description={DESCRIPTIONS[section]}
        scale={scale}
      >
        {section === "theme" && <ThemeSettings />}
        {section === "display" && <DisplaySettings />}
        {section === "weather" && <WeatherSettings />}
        {section === "account" && (
          <SettingsCard>
            <SettingsRows>
              <SignOutRow />
            </SettingsRows>
          </SettingsCard>
        )}
        {section === "more" && (
          <SettingsCard>
            <SettingsRows>
              <SettingsLinkRow
                icon={TrendingUp}
                label="Stocks and exchange rates"
                href="/stocks"
              />
              <SettingsLinkRow
                icon={ShieldCheck}
                label="Privacy policy"
                href="/privacy"
              />
            </SettingsRows>
          </SettingsCard>
        )}
      </MziziSectionsPage>
    </div>
  );
}
