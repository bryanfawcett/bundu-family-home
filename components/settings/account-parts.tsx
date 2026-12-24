"use client";

import { LogOut } from "@/components/ui/icons";
import { SettingsLinkRow } from "@/components/ui/settings-parts";
import { signOut } from "@/lib/auth/sign-out";

export function SignOutRow() {
  return (
    <SettingsLinkRow
      icon={LogOut}
      label="Sign out of this family"
      tone="danger"
      onClick={() => void signOut()}
    />
  );
}
