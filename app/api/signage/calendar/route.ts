import { NextRequest, NextResponse } from "next/server";
import { getValidToken } from "@/lib/api/google-auth";
import type { CalendarEvent } from "@/lib/types/signage";

export async function GET(request: NextRequest) {
  try {
    const accessToken = await getValidToken();

    const now = new Date();
    const timeMin = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).toISOString();
    const timeMax = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 14,
    ).toISOString();

    // Fetch all calendars to get names and colors
    const calListRes = await fetch(
      "https://www.googleapis.com/calendar/v3/users/me/calendarList",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!calListRes.ok) {
      throw new Error(`Google Calendar List API error: ${calListRes.status}`);
    }

    const calListData = await calListRes.json();
    const calendars: Array<{
      id: string;
      summary: string;
      backgroundColor: string;
      selected: boolean;
    }> = (calListData.items || []).map((item: Record<string, unknown>) => ({
      id: item.id,
      summary: item.summary || "(No name)",
      backgroundColor: item.backgroundColor || "#7986cb",
      selected: item.selected !== false,
    }));

    // Fetch events from all selected calendars in parallel
    const eventParams = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "30",
    });

    const calendarEvents = await Promise.all(
      calendars
        .filter((c) => c.selected)
        .map(async (cal) => {
          try {
            const res = await fetch(
              `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(cal.id)}/events?${eventParams.toString()}`,
              { headers: { Authorization: `Bearer ${accessToken}` } },
            );
            if (!res.ok) return [];
            const data = await res.json();
            return (data.items || []).map(
              (item: {
                id?: string;
                summary?: string;
                start?: { dateTime?: string; date?: string };
                end?: { dateTime?: string; date?: string };
                location?: string;
                colorId?: string;
              }) => ({
                id: item.id,
                summary: item.summary || "(No title)",
                start: item.start?.dateTime || item.start?.date || "",
                end: item.end?.dateTime || item.end?.date || "",
                allDay: !item.start?.dateTime,
                location: item.location,
                calendarName: cal.summary,
                calendarColor: item.colorId ? undefined : cal.backgroundColor,
              }),
            );
          } catch {
            return [];
          }
        }),
    );

    // Flatten and sort by start time
    const events: CalendarEvent[] = calendarEvents
      .flat()
      .sort(
        (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
      );

    return NextResponse.json({ events });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch calendar";
    console.error("Calendar API error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
