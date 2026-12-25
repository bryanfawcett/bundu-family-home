import { CloudSun, Info, Monitor, Palette, User } from "@/components/ui/icons";
import type { TvSettingsSection } from "@/components/ui/mzizi-tv-settings";
import { DELETION } from "@/lib/family/deletion";

export const PROFILE_PATH = "/profile";
export const SETTINGS_PATH = "/settings";

export type ScreenSection = "theme" | "display" | "weather";
export type SignInSection = "two-step" | "passkeys";
export type PrivacySection = "delete-account";
export type TvSection = ScreenSection | "account" | "more";

export const SETTINGS_TABS = [
  { id: "general", label: "General" },
  { id: "privacy", label: "Privacy" },
  { id: "security", label: "Security" },
] as const;
type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

/** What a row of the settings page opens, in place of its tab. */
export const SETTINGS_SECTIONS: Record<
  ScreenSection | SignInSection | PrivacySection,
  { tab: SettingsTab; title: string; description?: string }
> = {
  theme: {
    tab: "general",
    title: "Theme",
    description: "Changes how the family home looks on this screen.",
  },
  display: { tab: "general", title: "Display" },
  weather: { tab: "general", title: "Weather" },
  "delete-account": { tab: "privacy", title: DELETION.title },
  "two-step": {
    tab: "security",
    title: "Two-step sign-in",
    description: "A second check when you sign in.",
  },
  passkeys: {
    tab: "security",
    title: "Passkeys",
    description: "Signing in with your face, fingerprint or device PIN.",
  },
};

/** Settings, open at a tab or at one of its sections. */
export const settingsPath = (
  part: SettingsTab | keyof typeof SETTINGS_SECTIONS,
) => `${SETTINGS_PATH}#${part}`;

/** The whole room shares the account on a TV, so it can only sign out there. */
export const TV_SECTIONS: (TvSettingsSection & { id: TvSection })[] = [
  {
    id: "theme",
    label: "Theme",
    icon: Palette,
    description:
      "Changes how the family home looks on this TV. To add your own, open home.bundu.family/themes on a phone or computer.",
  },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
  {
    id: "account",
    label: "Account",
    icon: User,
    description:
      "To change how you sign in, open home.bundu.family/settings on a phone or computer.",
  },
  { id: "more", label: "More", icon: Info },
];

/** `/signage?settings=weather` names a section. Anything else opens the first one. */
export function screenSectionFrom(
  asked: string | null | undefined,
): ScreenSection {
  return asked === "display" || asked === "weather" ? asked : "theme";
}
