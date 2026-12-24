import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/auth/cookies";

/** POST /api/auth/sign-out: this device forgets the family. */
export function POST() {
  const response = NextResponse.json(
    { status: "signed_out" },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearSessionCookies(response);
  return response;
}
