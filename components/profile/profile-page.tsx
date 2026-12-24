"use client";

import { useEffect } from "react";
import { WhoIsIn } from "@/components/family/family-status";
import {
  PROFILE_PATH,
  SETTINGS_SECTIONS,
  settingsPath,
} from "@/components/settings/sections";
import { AppList } from "@/components/ui/app-list";
import {
  BookOpen,
  CloudSun,
  Grid,
  House,
  MessageCircle,
  Palette,
  ShieldCheck,
  Smartphone,
} from "@/components/ui/icons";
import {
  SettingsLinkRow,
  SettingsSection,
} from "@/components/ui/settings-parts";
import { BUNDU_APPS } from "@/lib/bundu-apps";
import { MESSAGES_PATH } from "@/lib/family/messages";
import { useFamilyStatus } from "@/lib/family/status";
import { useAddresses } from "@/lib/family/use-addresses";
import { goToPart, useAddressPart } from "@/lib/hooks/use-address-part";
import { usePhoneApp } from "@/lib/hooks/use-phone-app";
import { INSTALL_PATH } from "@/lib/install/links";
import { useSignageStore } from "@/lib/stores/signage-store";
import { OwnPage } from "./own-pages";
import { useAccountSecurity } from "./sign-in-settings";
import { Addresses } from "./addresses";
import { SignInOnly } from "./sign-in-only";

const TABS = [
  { id: "you", label: "You" },
  { id: "family", label: "My family" },
] as const;
const PARTS = [
  "you",
  "family",
  "addresses",
  "apps",
  "two-step",
  "passkeys",
] as const;

export function ProfilePage() {
  const part = useAddressPart(PARTS);
  const phoneApp = usePhoneApp();
  const isParent = useFamilyStatus().data?.isParent ?? false;
  // Links from before settings had a page of its own.
  const moved = part === "two-step" || part === "passkeys";
  useEffect(() => {
    if (moved && !phoneApp) window.location.replace(settingsPath(part));
  }, [moved, part, phoneApp]);

  const apps = part === "apps" && isParent;

  // The app has the rest on its own Profile.
  if (phoneApp) return <SignInOnly />;
  return (
    <OwnPage
      view="profile"
      tabs={[...TABS]}
      activeTab={part === "family" ? "family" : "you"}
      columns
      section={
        apps
          ? {
              id: "apps",
              title: "Bundu apps",
              description: "The same sign-in works in all of them.",
              onBack: () => goToPart("you"),
            }
          : part === "addresses"
            ? {
                id: "addresses",
                title: "Home and work",
                description: "Only you can see these. Your family can't.",
                onBack: () => goToPart("you"),
              }
            : undefined
      }
    >
      {part === "addresses" ? (
        <Addresses />
      ) : apps ? (
        <div className="overflow-hidden rounded-[14px] border border-border bg-card">
          <AppList apps={BUNDU_APPS} currentApp="bundu-family" />
        </div>
      ) : part === "family" ? (
        <MyFamily />
      ) : (
        <You isParent={isParent} />
      )}
    </OwnPage>
  );
}

function You({ isParent }: { isParent: boolean }) {
  const place = useSignageStore((s) => s.weatherLocation);
  const { data: security } = useAccountSecurity();
  const { data: addresses } = useAddresses();
  return (
    <>
      <SettingsSection title="Your details">
        {/* A child has none. */}
        {addresses?.canSave && (
          <SettingsLinkRow
            icon={House}
            label="Home and work address"
            value={
              addresses.home
                ? addresses.work
                  ? "Both saved"
                  : "Home saved"
                : addresses.work
                  ? "Work saved"
                  : "Not set"
            }
            section="addresses"
            href={`${PROFILE_PATH}#addresses`}
          />
        )}
        <SettingsLinkRow
          icon={CloudSun}
          label="Place for the weather"
          value={place?.name ?? "Not known yet"}
          href={settingsPath("weather")}
        />
        <SettingsLinkRow
          icon={ShieldCheck}
          label="How you sign in"
          value={
            security &&
            `${SETTINGS_SECTIONS["two-step"].title} is ${security.twoFactor.on ? "on" : "off"}`
          }
          href={settingsPath("security")}
        />
      </SettingsSection>
      <SettingsSection title="Apps">
        {/* The others are not made for children. */}
        {isParent && (
          <SettingsLinkRow
            icon={Grid}
            label="Bundu apps"
            value="News, Weather, Events, Family"
            section="apps"
            href={`${PROFILE_PATH}#apps`}
          />
        )}
        <SettingsLinkRow
          icon={Smartphone}
          label="Install on another device"
          value="Phone, tablet or TV"
          href={INSTALL_PATH}
        />
      </SettingsSection>
    </>
  );
}

function MyFamily() {
  const { data: status } = useFamilyStatus();
  return (
    <>
      <WhoIsIn here={status?.here} waiting={status?.waiting} />
      <SettingsSection title={status?.familyName ?? "Together"}>
        <SettingsLinkRow
          icon={MessageCircle}
          label="Chat and board"
          href={MESSAGES_PATH}
        />
        <SettingsLinkRow
          icon={Palette}
          label="Your family's themes"
          href="/themes"
        />
        <SettingsLinkRow
          icon={BookOpen}
          label="How family messages work"
          href="/help/family-messages"
        />
      </SettingsSection>
    </>
  );
}
