"use client";

import { useEffect, useRef, useState } from "react";
import {
  CircleUser,
  CloudSun,
  Info,
  LogOut,
  Maximize,
  Monitor,
  Palette,
  ShieldCheck,
  TrendingUp,
  X,
} from "lucide-react";
import {
  MziziSettingsPage,
  type SettingSection,
} from "@/components/ui/mzizi-settings-page";
import {
  ActionRow,
  BUTTON,
  ChoicePills,
  INPUT,
  SettingsCard,
  SettingsRows,
  ToggleRow,
} from "@/components/ui/settings-parts";
import { useSignageStore } from "@/lib/stores/signage-store";
import { useFullscreen } from "@/lib/hooks/use-fullscreen";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { familyThemeId } from "@/lib/family-themes/theme";
import { useFamilyThemes } from "@/lib/hooks/use-family-themes";
import { THEMES, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

const WIDGET_LABELS: Record<string, string> = {
  weather: "Weather",
  clock: "Clock",
  news: "News Headlines",
};

const SECTIONS = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "account", label: "Account", icon: CircleUser },
  { id: "more", label: "More", icon: Info },
] as const satisfies SettingSection<string>[];

type SectionId = (typeof SECTIONS)[number]["id"];

interface SettingsOverlayProps {
  onClose: () => void;
  /** Makes the page larger on screens that report more pixels. */
  scale?: number;
}

export function SettingsOverlay({ onClose, scale = 1 }: SettingsOverlayProps) {
  const tvApp = useTvApp();
  const [section, setSection] = useState<SectionId>("theme");
  const pageRef = useRef<HTMLDivElement>(null);
  useRemoteNavigation(pageRef);

  useEffect(() => {
    pageRef.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  }, []);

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
      <div style={{ zoom: scale }}>
        <MziziSettingsPage
          title="Settings"
          titleId="settings-title"
          sections={[...SECTIONS]}
          activeSection={section}
          onSectionChange={setSection}
          action={
            <button
              type="button"
              data-remote-row
              onClick={onClose}
              className={BUTTON.outline}
            >
              <X className="h-5 w-5" aria-hidden="true" />
              Close
            </button>
          }
        >
          {section === "theme" && <ThemeSettings tvApp={tvApp} />}
          {section === "display" && <DisplaySettings tvApp={tvApp} />}
          {section === "weather" && <WeatherSettings />}
          {section === "account" && <AccountSettings tvApp={tvApp} />}
          {section === "more" && <MoreSettings tvApp={tvApp} />}
        </MziziSettingsPage>
      </div>
    </div>
  );
}

function ThemeSettings({ tvApp }: { tvApp: boolean }) {
  const theme = useSignageStore((s) => s.theme);
  const setTheme = useSignageStore((s) => s.setTheme);
  const { data: uploaded = [] } = useFamilyThemes();
  const themes: { id: ThemeId; name: string }[] = [
    ...THEMES,
    ...uploaded.map(({ id, theme: { name } }) => ({
      id: familyThemeId(id),
      name,
    })),
  ];
  return (
    <SettingsCard
      title="Theme"
      description={
        // A TV has no files to choose from, so it only says where to go.
        tvApp
          ? "Changes how the family home looks on this TV. To add your own, open home.bundu.family/themes on a phone or computer."
          : "Changes how the family home looks on this screen."
      }
    >
      <ChoicePills options={themes} value={theme} onChange={setTheme} />
      {!tvApp && (
        <SettingsRows>
          <ActionRow icon={Palette} label="Add your own theme" href="/themes" />
        </SettingsRows>
      )}
    </SettingsCard>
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
              label={WIDGET_LABELS[widget]}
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
            checked={screenSaver}
            onChange={() => store.setScreenSaver(!screenSaver)}
          />
          <ToggleRow
            label="Keep the screen on"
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

function WeatherSettings() {
  const location = useSignageStore((s) => s.weatherLocation);
  const setLocation = useSignageStore((s) => s.setWeatherLocation);
  const [place, setPlace] = useState(location?.name || "");
  const [status, setStatus] = useState("");

  const findPlace = async () => {
    setStatus("");
    if (!place.trim()) {
      setLocation(null);
      return;
    }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`,
      );
      const results = await res.json();
      if (results.length > 0) {
        setLocation({
          lat: parseFloat(results[0].lat),
          lon: parseFloat(results[0].lon),
          name: results[0].display_name.split(",")[0],
          // Manual choices are sticky: the display never re-detects over them.
          source: "manual",
        });
      } else {
        setStatus("No place found with that name.");
      }
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <SettingsCard
      title="Weather"
      description={
        location
          ? `Now showing the weather for ${location.name}.`
          : "Your place is found for you, or you can type it."
      }
    >
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          void findPlace();
        }}
      >
        <label htmlFor="weather-location" className="block font-medium">
          Weather location
        </label>
        <div data-remote-row className="flex gap-3">
          <input
            id="weather-location"
            type="text"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Town or city"
            className={cn(INPUT, "flex-1")}
          />
          <button type="submit" className={BUTTON.primary}>
            Set
          </button>
        </div>
        <div role="status">{status}</div>
      </form>
    </SettingsCard>
  );
}

function AccountSettings({ tvApp }: { tvApp: boolean }) {
  const handleSignOut = async () => {
    const response = await fetch("/api/auth/sign-out", { method: "POST" });
    if (response.ok) window.location.replace("/sign-in");
  };
  return (
    <SettingsCard
      title="Account"
      description={
        // The whole room shares the account signed in on a TV.
        tvApp
          ? "To change how you sign in, open home.bundu.family/profile on a phone or computer."
          : "See how you sign in, turn two-step sign-in on or off, and remove passkeys."
      }
    >
      <SettingsRows>
        {!tvApp && (
          <ActionRow icon={CircleUser} label="Your profile" href="/profile" />
        )}
        <ActionRow
          icon={LogOut}
          label="Sign out of this family"
          destructive
          onSelect={() => void handleSignOut()}
        />
      </SettingsRows>
    </SettingsCard>
  );
}

function MoreSettings({ tvApp }: { tvApp: boolean }) {
  return (
    <>
      <SettingsCard title="More">
        <SettingsRows>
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
      )}
    </>
  );
}
