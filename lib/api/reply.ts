import { NextResponse } from "next/server";

/** Every answer is about one family, so nothing in between may keep it. */
export function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
