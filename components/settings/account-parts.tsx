"use client";

import { LogOut } from "@/components/ui/icons";
import { SettingsLinkRow } from "@/components/ui/settings-parts";
import { signOut } from "@/lib/auth/sign-out";
import { useFamilyStatus } from "@/lib/family/status";

/** Who is signed in, above the list of sections. */
export function SignedInAs() {
  const { data: status } = useFamilyStatus();
  const name = status?.name ?? status?.email;
  if (!name) return null;
  return (
    <div className="flex items-center gap-3 md:px-3">
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary font-serif text-xl font-bold text-primary-foreground"
      >
        {name.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 leading-snug [overflow-wrap:anywhere]">
        <p className="font-semibold">{name}</p>
        {status?.name && status.email && (
          <p className="text-sm text-muted-foreground">{status.email}</p>
        )}
      </div>
    </div>
  );
}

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
