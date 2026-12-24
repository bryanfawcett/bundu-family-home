"use client";

import { ThemeCards } from "@/components/signage/theme-cards";
import {
  ChoicePills,
  SettingsCard,
  SettingsRows,
  ToggleRow,
} from "@/components/ui/settings-parts";
import { useFamilyThemes } from "@/lib/hooks/use-family-themes";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { WIDGETS } from "@/lib/signage/widgets";
import { useSignageStore } from "@/lib/stores/signage-store";

/** What this screen looks like and shows, on a TV and in a browser. */

export function ThemeSettings() {
  const theme = useSignageStore((s) => s.theme);
  const setTheme = useSignageStore((s) => s.setTheme);
  const { data: uploaded = [] } = useFamilyThemes();
  return <ThemeCards uploaded={uploaded} value={theme} onChange={setTheme} />;
}

export function DisplaySettings() {
  const store = useSignageStore();
  const tvApp = useTvApp();
  // The TV app lets the TV sleep unless the family asks it not to; a browser
  // display has always stayed on.
  const keepScreenOn = store.keepScreenOn ?? !tvApp;
  const screenSaver = store.screenSaver ?? tvApp;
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
          {WIDGETS.map(({ id, ...words }) => (
            <ToggleRow
              key={id}
              {...words}
              checked={store.widgetVisibility[id]}
              onChange={() => store.toggleWidget(id)}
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
        </SettingsRows>
      </SettingsCard>
    </>
  );
}
