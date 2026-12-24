"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Maximize,
  Palette,
  ShieldCheck,
  Smartphone,
  TrendingUp,
} from "@/components/ui/icons";
import { AppHeader } from "@/components/layout/app-nav";
import { SignedInAs, SignOutRow } from "@/components/settings/account-parts";
import {
  browserGroups,
  PROFILE_PATH,
  TV_GROUPS,
  type AnySection,
  type SettingsSection,
} from "@/components/settings/sections";
import { MziziSectionsPage } from "@/components/ui/mzizi-sections-page";
import {
  ActionRow,
  ChoicePills,
  SettingsCard,
  SettingsRows,
  ToggleRow,
} from "@/components/ui/settings-parts";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useSidebar } from "@/lib/hooks/use-sidebar";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { ThemeCards } from "./theme-cards";
import { WeatherSettings } from "./weather-settings";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { useFamilyThemes } from "@/lib/hooks/use-family-themes";
import { INSTALL_PATH } from "@/lib/install/links";

const WIDGETS: Record<string, { label: string; description: string }> = {
  weather: { label: "Weather", description: "The weather at your place." },
  clock: { label: "Clock", description: "The time and the date." },
  news: {
    label: "News Headlines",
    description: "Not written for children, so it starts off.",
  },
  messages: {
    label: "Family Campfire",
    description: "The newest messages and notices.",
  },
};

/** Under the heading of the section. */
const DESCRIPTIONS: Partial<
  Record<AnySection, { tv: string; browser: string }>
> = {
  theme: {
    // A TV has no files to choose from, so it only says where to go.
    tv: "Changes how the family home looks on this TV. To add your own, open home.bundu.family/themes on a phone or computer.",
    browser: "Changes how the family home looks on this screen.",
  },
  account: {
    tv: "To change how you sign in, open home.bundu.family/profile on a phone or computer.",
    browser: "",
  },
};

interface SettingsOverlayProps {
  onClose: () => void;
  /** The one to start on. */
  first: SettingsSection;
  scale?: number;
}

export function SettingsOverlay({
  onClose,
  first,
  scale,
}: SettingsOverlayProps) {
  const tvApp = useTvApp();
  const sidebar = useSidebar();
  const [section, setSection] = useState<AnySection>(first);
  const pageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useRemoteNavigation(pageRef);

  useEffect(() => {
    // A phone has no list beside the section, so the heading gets it there.
    headingRef.current?.focus();
    pageRef.current
      ?.querySelector<HTMLElement>("[data-remote-column] [aria-current]")
      ?.focus();
    // A page that opens on settings finds out only then that it is on a TV.
  }, [tvApp]);

  return (
    <div
      ref={pageRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      // A bright page would light up a dark living room.
      data-mode={tvApp ? "dark" : undefined}
      className="mzizi-page pointer-events-auto absolute inset-0 z-50 overflow-y-auto bg-background"
    >
      <MziziSectionsPage
        header={!tvApp && <AppHeader current="profile" sidebar={sidebar} />}
        // A remote needs the names, and has nothing to open the list with.
        sidebarOpen={tvApp || sidebar.open}
        title="Settings"
        titleId="settings-title"
        lead={!tvApp && <SignedInAs />}
        groups={tvApp ? TV_GROUPS : browserGroups("settings")}
        active={section}
        onSectionChange={setSection}
        open
        back={{ label: "Profile", href: PROFILE_PATH }}
        close={{ onSelect: onClose }}
        footer={!tvApp && <SignOutRow />}
        description={DESCRIPTIONS[section]?.[tvApp ? "tv" : "browser"]}
        headingRef={headingRef}
        scale={scale}
      >
        {section === "theme" && <ThemeSettings tvApp={tvApp} />}
        {section === "display" && <DisplaySettings tvApp={tvApp} />}
        {section === "weather" && <WeatherSettings />}
        {section === "account" && (
          <SettingsCard>
            <SettingsRows>
              <SignOutRow />
            </SettingsRows>
          </SettingsCard>
        )}
        {section === "more" && <MoreSettings tvApp={tvApp} />}
      </MziziSectionsPage>
    </div>
  );
}

function ThemeSettings({ tvApp }: { tvApp: boolean }) {
  const theme = useSignageStore((s) => s.theme);
  const setTheme = useSignageStore((s) => s.setTheme);
  const { data: uploaded = [] } = useFamilyThemes();
  return (
    <>
      <ThemeCards uploaded={uploaded} value={theme} onChange={setTheme} />
      {!tvApp && (
        <SettingsCard>
          <SettingsRows>
            <ActionRow
              icon={Palette}
              label="Add your own theme"
              href="/themes"
            />
          </SettingsRows>
        </SettingsCard>
      )}
    </>
  );
}

function DisplaySettings({ tvApp }: { tvApp: boolean }) {
  const store = useSignageStore();
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  // The TV app lets the TV sleep unless the family asks it not to; a browser
  // display has always stayed on.
  const keepScreenOn = store.keepScreenOn ?? !tvApp;
  const screenSaver = store.screenSaver ?? tvApp;
  const widgets = Object.keys(store.widgetVisibility) as Array<
    keyof typeof store.widgetVisibility
  >;
  return (
    <>
      <SettingsCard title="Clock format">
        <ChoicePills
          options={[
            { id: "12h", name: "12h" },
            { id: "24h", name: "24h" },
          ]}
          value={store.clockFormat}
          onChange={store.setClockFormat}
        />
      </SettingsCard>

      <SettingsCard title="Widgets">
        <SettingsRows>
          {widgets.map((widget) => (
            <ToggleRow
              key={widget}
              {...WIDGETS[widget]}
              checked={store.widgetVisibility[widget]}
              onChange={() => store.toggleWidget(widget)}
            />
          ))}
        </SettingsRows>
      </SettingsCard>

      <SettingsCard title="Screen">
        <SettingsRows>
          <ToggleRow
            label="Screen saver"
            description="A moving scene with the time, after four quiet minutes."
            checked={screenSaver}
            onChange={() => store.setScreenSaver(!screenSaver)}
          />
          <ToggleRow
            label="Keep the screen on"
            description="Stops this screen going to sleep while the family home is open."
            checked={keepScreenOn}
            onChange={() => store.setKeepScreenOn(!keepScreenOn)}
          />
          {/* The TV app always fills the screen. */}
          {!tvApp && (
            <ActionRow
              icon={Maximize}
              label={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
              onSelect={toggleFullscreen}
            />
          )}
        </SettingsRows>
      </SettingsCard>
    </>
  );
}

function MoreSettings({ tvApp }: { tvApp: boolean }) {
  return (
    <>
      <SettingsCard>
        <SettingsRows>
          {!tvApp && (
            <>
              <ActionRow
                icon={Smartphone}
                label="Install on another device"
                href={INSTALL_PATH}
              />
              <ActionRow icon={BookOpen} label="Guides" href="/help" />
            </>
          )}
          <ActionRow
            icon={TrendingUp}
            label="Stocks and exchange rates"
            href="/stocks"
          />
          <ActionRow
            icon={ShieldCheck}
            label="Privacy policy"
            href="/privacy"
          />
        </SettingsRows>
      </SettingsCard>
      {!tvApp && (
        <div className="max-md:hidden">
          {" "}
          <SettingsCard title="Keyboard shortcuts">
            <dl className="space-y-2">
              {[
                ["F", "Fullscreen"],
                ["S", "Settings"],
                ["Esc", "Close"],
              ].map(([key, action]) => (
                <div key={key} className="flex gap-3">
                  <dt className="w-12">
                    <kbd className="rounded bg-muted px-2 py-1 font-mono">
                      {key}
                    </kbd>
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </SettingsCard>
        </div>
      )}
    </>
  );
}
