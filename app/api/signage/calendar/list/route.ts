import { NextResponse } from "next/server";
import { getValidToken } from "@/lib/api/google-auth";

export async function GET() {
  try {
    const accessToken = await getValidToken();

    const response = await fetch(
      "https://www.googleapis.com/calendar/v3/users/me/calendarList",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (!response.ok) {
      throw new Error(`Google Calendar List API error: ${response.status}`);
    }

    const data = await response.json();

    const calendars = (data.items || []).map(
      (item: {
        id: string;
        summary: string;
        primary?: boolean;
        backgroundColor?: string;
      }) => ({
        id: item.id,
        summary: item.summary,
        primary: item.primary || false,
        backgroundColor: item.backgroundColor || "#7986cb",
      }),
    );

    return NextResponse.json({ calendars });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch calendar list";
    console.error("Calendar list error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
