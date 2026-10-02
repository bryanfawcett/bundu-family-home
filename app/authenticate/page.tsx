"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStytchB2BClient } from "@stytch/nextjs/b2b";

export default function AuthenticatePage() {
  const router = useRouter();
  const stytch = useStytchB2BClient();

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    const tokenType = new URLSearchParams(window.location.search).get(
      "stytch_token_type",
    );

    if (token && tokenType === "magic_links") {
      stytch.magicLinks
        .authenticate({
          magic_links_token: token,
          session_duration_minutes: 60 * 24 * 7,
        })
        .then(() => {
          router.push("/dashboard");
        })
        .catch((err) => {
          console.error("Authentication failed:", err);
          router.push("/login?error=auth_failed");
        });
    } else {
      router.push("/login");
    }
  }, [router, stytch]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-primary" />
        <p className="text-sm text-muted-foreground">Authenticating...</p>
      </div>
    </div>
  );
}
