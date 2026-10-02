import { NextResponse } from "next/server";
import { getValidToken } from "@/lib/api/google-auth";
import type { GoogleTask } from "@/lib/types/signage";

export async function GET() {
  try {
    const accessToken = await getValidToken();

    // Fetch all task lists
    const listsRes = await fetch(
      "https://tasks.googleapis.com/tasks/v1/users/@me/lists",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!listsRes.ok) {
      throw new Error(`Google Tasks Lists API error: ${listsRes.status}`);
    }

    const listsData = await listsRes.json();
    const taskLists: Array<{ id: string; title: string }> = (
      listsData.items || []
    ).map((item: Record<string, unknown>) => ({
      id: item.id,
      title: item.title || "(No name)",
    }));

    // Fetch tasks from each list in parallel
    const params = new URLSearchParams({
      showCompleted: "false",
      maxResults: "10",
    });

    const allTasks = await Promise.all(
      taskLists.map(async (list) => {
        try {
          const res = await fetch(
            `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(list.id)}/tasks?${params.toString()}`,
            { headers: { Authorization: `Bearer ${accessToken}` } },
          );
          if (!res.ok) return [];
          const data = await res.json();
          return (data.items || []).map((item: Record<string, unknown>) => ({
            id: item.id,
            title: item.title || "(No title)",
            due: item.due,
            notes: item.notes,
            listName: list.title,
          }));
        } catch {
          return [];
        }
      }),
    );

    const tasks: GoogleTask[] = allTasks.flat();

    return NextResponse.json({ tasks });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch tasks";
    console.error("Tasks API error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
