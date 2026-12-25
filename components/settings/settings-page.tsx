"use client";

import { useEffect } from "react";
import { OwnPage } from "@/components/profile/own-pages";
import { SignInOnly } from "@/components/profile/sign-in-only";
import {
  SignInSettings,
  useAccountSecurity,
} from "@/components/profile/sign-in-settings";
import { WeatherSettings } from "@/components/signage/weather-settings";
import {
  Ban,
  BookOpen,
  CloudSun,
  Key,
  MessageCircle,
  Monitor,
  Palette,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  UserX,
} from "@/components/ui/icons";
import {
  InSection,
  SettingsCard,
  SettingsLinkRow,
  SettingsRows,
  SettingsSection,
} from "@/components/ui/settings-parts";
import { DISPLAY_PATH } from "@/lib/auth/paths";
import { DELETION } from "@/lib/family/deletion";
import { familyThemeId } from "@/lib/family-themes/theme";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { goToPart, useAddressPart } from "@/lib/hooks/use-address-part";
import { useFamilyThemes } from "@/lib/hooks/use-family-themes";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { useTvApp } from "@/lib/hooks/use-tv-app";
import { INSTALL_PATH } from "@/lib/install/links";
import { useSignageStore } from "@/lib/stores/signage-store";
import { THEMES } from "@/lib/themes";
import { SignOutRow } from "./account-parts";
import { DeleteAccount, useDeletionAsked } from "./delete-account";
import { DisplaySettings, ThemeSettings } from "./screen-settings";
import { SETTINGS_SECTIONS, SETTINGS_TABS, settingsPath } from "./sections";

type Section = keyof typeof SETTINGS_SECTIONS;
type Tab = (typeof SETTINGS_TABS)[number]["id"];
const isSection = (part: string): part is Section =>
  Object.hasOwn(SETTINGS_SECTIONS, part);
const PARTS = [
  ...SETTINGS_TABS.map(({ id }) => id),
  ...Object.keys(SETTINGS_SECTIONS),
] as (Tab | Section)[];

/** Everything this person can change, on a phone, tablet or computer. */
export function SettingsPage() {
  const part = useAddressPart(PARTS);
  const phoneApp = usePhoneApp();
  const tvApp = useTvApp();
  useEffect(() => {
    // A TV has its own, over the display, that a remote can move through.
    if (tvApp) window.location.replace(`${DISPLAY_PATH}?settings=${part}`);
  }, [tvApp, part]);

  if (phoneApp) return <SignInOnly />;
  const open = isSection(part) ? part : undefined;
  const tab = open ? SETTINGS_SECTIONS[open].tab : (part as Tab) || "general";
  return (
    <OwnPage
      view="settings"
      tabs={[...SETTINGS_TABS]}
      activeTab={tab}
      columns
      section={
        open && {
          id: open,
          title: SETTINGS_SECTIONS[open].title,
          description: SETTINGS_SECTIONS[open].description,
          onBack: () => goToPart(tab),
        }
      }
    >
      {open ? (
        // Leaving a section drops whatever was half done in it.
        <div key={open} className="space-y-5">
          <InSection value>
            <OpenSection section={open} />
          </InSection>
        </div>
      ) : tab === "general" ? (
        <General />
      ) : tab === "privacy" ? (
        <Privacy />
      ) : (
        <Security />
      )}
    </OwnPage>
  );
}

function OpenSection({ section }: { section: Section }) {
  switch (section) {
    case "theme":
      return (
        <>
          <ThemeSettings />
          <SettingsCard>
            <SettingsRows>
              <SettingsLinkRow
                icon={Palette}
                label="Add your own theme"
                href="/themes"
              />
            </SettingsRows>
          </SettingsCard>
        </>
      );
    case "display":
      return (
        <>
          <DisplaySettings />
          <Shortcuts />
        </>
      );
    case "weather":
      return <WeatherSettings />;
    case "delete-account":
      return <DeleteAccount />;
    default:
      return <SignInSettings section={section} />;
  }
}

function General() {
  const { theme, clockFormat, weatherLocation } = useSignageStore();
  const { data: uploaded = [] } = useFamilyThemes();
  const themeName =
    THEMES.find(({ id }) => id === theme)?.name ??
    uploaded.find(({ id }) => familyThemeId(id) === theme)?.theme.name;
  return (
    <>
      <SettingsSection title="This screen">
        <SettingsLinkRow
          icon={Palette}
          label="Theme"
          value={themeName}
          section="theme"
          href={settingsPath("theme")}
        />
        <SettingsLinkRow
          icon={Monitor}
          label="Display"
          value={clockFormat === "24h" ? "24-hour clock" : "12-hour clock"}
          section="display"
          href={settingsPath("display")}
        />
        <SettingsLinkRow
          icon={CloudSun}
          label="Weather"
          value={weatherLocation?.name ?? "Place not known yet"}
          section="weather"
          href={settingsPath("weather")}
        />
      </SettingsSection>
      <SettingsSection title="More">
        <SettingsLinkRow
          icon={Smartphone}
          label="Install on another device"
          href={INSTALL_PATH}
        />
        <SettingsLinkRow
          icon={TrendingUp}
          label="Stocks and exchange rates"
          href="/stocks"
        />
        <SettingsLinkRow icon={BookOpen} label="Help" href="/help" />
        <SignOutRow />
      </SettingsSection>
    </>
  );
}

function Privacy() {
  const asked = useDeletionAsked();
  return (
    <>
      <SettingsSection
        title="Your family's privacy"
        description="Only people a parent added can see the family's messages."
      >
        <SettingsLinkRow
          icon={Ban}
          label="People you blocked"
          value="Under People in the family chat"
          href={MESSAGES_PATH}
        />
        <SettingsLinkRow
          icon={MessageCircle}
          label="Who can read what you write"
          href="/help/family-messages"
        />
        <SettingsLinkRow
          icon={ShieldCheck}
          label="Privacy policy"
          href="/privacy"
        />
      </SettingsSection>
      <SettingsSection title="Your account">
        <SettingsLinkRow
          icon={UserX}
          label={DELETION.title}
          value={asked}
          section="delete-account"
          href={settingsPath("delete-account")}
        />
      </SettingsSection>
    </>
  );
}

function Security() {
  const { data } = useAccountSecurity();
  const passkeys = data?.passkeys.length;
  return (
    <SettingsSection title="Signing in">
      <SettingsLinkRow
        icon={ShieldCheck}
        label="Two-step sign-in"
        value={data && (data.twoFactor.on ? "On" : "Off")}
        section="two-step"
        href={settingsPath("two-step")}
      />
      <SettingsLinkRow
        icon={Key}
        label="Passkeys"
        value={
          passkeys === undefined
            ? undefined
            : passkeys === 0
              ? "None"
              : `${passkeys} ${passkeys === 1 ? "passkey" : "passkeys"}`
        }
        section="passkeys"
        href={settingsPath("passkeys")}
      />
    </SettingsSection>
  );
}

/** For a computer, which has the keys. */
function Shortcuts() {
  return (
    <div className="max-md:hidden">
      <SettingsCard title="Keyboard shortcuts">
        <dl className="space-y-2">
          {[
            ["F", "Fill the screen, or stop filling it"],
            ["S", "Settings"],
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
  );
}
