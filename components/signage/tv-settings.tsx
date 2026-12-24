"use client";

import { useState } from "react";
import { SignOutRow } from "@/components/settings/account-parts";
import {
  DisplaySettings,
  ThemeSettings,
} from "@/components/settings/screen-settings";
import { TV_SECTIONS, type TvSection } from "@/components/settings/sections";
import { ShieldCheck, TrendingUp } from "@/components/ui/icons";
import { MziziTvSettings } from "@/components/ui/mzizi-tv-settings";
import {
  InSection,
  SettingsCard,
  SettingsLinkRow,
  SettingsRows,
} from "@/components/ui/settings-parts";
import { WeatherSettings } from "./weather-settings";

/** Settings on a TV, over the display. A browser has them on a page. */
export function TvSettings({
  onClose,
  first,
}: {
  onClose: () => void;
  /** The one to start on. */
  first: TvSection;
}) {
  const [section, setSection] = useState(first);
  return (
    <MziziTvSettings
      sections={TV_SECTIONS}
      activeSection={section}
      onSectionChange={(id) => setSection(id as TvSection)}
      onClose={onClose}
      // A bright page would light up a dark living room.
      data-mode="dark"
      className="mzizi-page"
    >
      <InSection value>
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
      </InSection>
    </MziziTvSettings>
  );
}
