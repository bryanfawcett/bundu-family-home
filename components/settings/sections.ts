import {
  User,
  CloudSun,
  Info,
  Key,
  Monitor,
  Palette,
  ShieldCheck,
} from "@/components/ui/icons";
import type {
  PageSection,
  SectionGroup,
} from "@/components/ui/mzizi-sections-page";
import { DISPLAY_PATH } from "@/lib/auth/paths";

export const PROFILE_PATH = "/profile";

export type SettingsSection =
  | "theme"
  | "display"
  | "weather"
  | "account"
  | "more";
export type SignInSection = "two-step" | "passkeys";
export type ProfileSection = "name" | SignInSection;
export type AnySection = SettingsSection | ProfileSection;

const SCREEN: PageSection<SettingsSection>[] = [
  { id: "theme", label: "Theme", icon: Palette },
  { id: "display", label: "Display", icon: Monitor },
  { id: "weather", label: "Weather", icon: CloudSun },
];
const MORE: PageSection<SettingsSection> = {
  id: "more",
  label: "More",
  icon: Info,
};
const SIGN_IN: PageSection<SignInSection>[] = [
  { id: "two-step", label: "Two-step sign-in", icon: ShieldCheck },
  { id: "passkeys", label: "Passkeys", icon: Key },
];

const YOU: PageSection<ProfileSection> = {
  id: "name",
  label: "Your name",
  icon: User,
};

/** The whole room shares the account on a TV, so it can only sign out there. */
export const TV_GROUPS: SectionGroup<AnySection>[] = [
  {
    sections: [
      ...SCREEN,
      { id: "account", label: "Account", icon: User },
      MORE,
    ],
  },
];

/**
 * Settings opens over the display and the profile is a page, but both have the
 * same list, so each links to the sections of the other.
 */
export function browserGroups(
  on: "settings" | "profile",
): SectionGroup<AnySection>[] {
  const settings = (section: PageSection<SettingsSection>) =>
    on === "settings"
      ? section
      : { ...section, href: `${DISPLAY_PATH}?settings=${section.id}` };
  return [
    { label: "This screen", sections: SCREEN.map(settings) },
    {
      label: "You",
      sections: [YOU, ...SIGN_IN].map((section) => ({
        ...section,
        href: `${on === "profile" ? "" : PROFILE_PATH}#${section.id}`,
      })),
    },
    { sections: [settings({ ...MORE, label: "Help and more" })] },
  ];
}

/** `?settings=weather` names a section. Anything else opens the first one. */
export function settingsSectionFrom(
  asked: string | null | undefined,
): SettingsSection {
  return [...SCREEN, MORE].find(({ id }) => id === asked)?.id ?? "theme";
}
