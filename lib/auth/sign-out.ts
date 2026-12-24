import { forgetLocalCopy } from "@/lib/family/local-copy";

/** Signs this device out and removes the family's messages from it. */
export async function signOut() {
  const response = await fetch("/api/auth/sign-out", { method: "POST" });
  if (!response.ok) return;
  await forgetLocalCopy();
  window.location.replace("/sign-in");
}
