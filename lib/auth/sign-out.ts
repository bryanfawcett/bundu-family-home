import { forgetLocalCopy } from "@/lib/family/local-copy";
import { isTvApp } from "@/lib/signage/tv-app";

/** Signs this device out and removes the family's messages from it. */
export async function signOut() {
  const response = await fetch("/api/auth/sign-out", { method: "POST" });
  if (!response.ok) return;
  const { next }: { next: string } = await response.json();
  await forgetLocalCopy();
  // The TV app opens only this site, and has no sign-in of its own to end.
  window.location.replace(isTvApp() ? "/sign-in" : next);
}
