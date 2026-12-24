"use client";

import type { ReactNode } from "react";
import { AppHeader, AppNav } from "@/components/layout/app-nav";
import { PROFILE_PATH, SETTINGS_PATH } from "@/components/settings/sections";
import { Users } from "@/components/ui/icons";
import { BOTTOM_NAV_CLEARANCE } from "@/components/ui/mzizi-bottom-nav";
import { MziziProfileCard } from "@/components/ui/mzizi-profile-card";
import {
  MziziProfileTabs,
  type MziziProfileTabsProps,
} from "@/components/ui/mzizi-profile-tabs";
import { useFamilyStatus } from "@/lib/family/status";
import { useSaveName } from "@/lib/family/use-save-name";
import { goToPart } from "@/lib/hooks/use-address-part";
import { cn } from "@/lib/utils";

/** Profile and Settings: Mzizi's card and tabs, the same on both. */
export function OwnPage({
  view,
  children,
  ...tabs
}: Omit<MziziProfileTabsProps, "onTabChange"> & {
  view: "profile" | "settings";
  children: ReactNode;
}) {
  const { data: status, isPending, isError, refetch } = useFamilyStatus();
  const isParent = status?.isParent ?? false;
  const saveName = useSaveName();
  return (
    <div className="mzizi-page min-h-screen bg-background text-foreground">
      <AppHeader />
      <main
        id="main-content"
        className={cn(
          "mx-auto w-full max-w-5xl space-y-3.5 px-[17px] pt-3.5 text-[1.0625rem] leading-relaxed sm:px-7",
          BOTTOM_NAV_CLEARANCE,
        )}
      >
        <MziziProfileCard
          view={view}
          name={status?.name ?? "You"}
          detail={isParent ? "Parent in your family" : "Member of your family"}
          detailIcon={<Users />}
          // A child's page has nothing that could be passed on to a stranger.
          email={(isParent && status?.email) || undefined}
          onNameSave={saveName}
          nameSavedText="Saved. Your family and your other Mukoko apps now use this name."
          loading={isPending}
          failed={isError}
          onRetry={() => void refetch()}
          switchHref={view === "profile" ? SETTINGS_PATH : PROFILE_PATH}
        />
        <MziziProfileTabs
          label={view === "profile" ? "Profile" : "Settings"}
          onTabChange={goToPart}
          {...tabs}
        >
          {children}
        </MziziProfileTabs>
      </main>
      <AppNav current="profile" />
    </div>
  );
}
