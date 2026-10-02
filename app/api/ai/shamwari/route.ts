import { NextRequest } from "next/server";
import { streamShamwariTask, type ShamwariRequest } from "@/lib/api/shamwari";
import { getCurrentUser } from "@/lib/auth/get-user";
import { withApiHandler } from "@/lib/api/with-api-handler";

/**
 * POST /api/ai/shamwari
 *
 * Shamwari agentic AI endpoint. Streams responses as Server-Sent Events.
 * Use for interactive agentic workflows: research, email processing, task management.
 *
 * Body: { prompt: string, sessionId?: string, maxTurns?: number }
 */
export const POST = withApiHandler(async (request: NextRequest) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Anthropic API key not configured" },
      { status: 503 },
    );
  }

  const user = await getCurrentUser();
  const body = await request.json();
  const { prompt, sessionId, maxTurns } = body as {
    prompt: string;
    sessionId?: string;
    maxTurns?: number;
  };

  if (!prompt) {
    return Response.json({ error: "Missing prompt" }, { status: 400 });
  }

  const shamwariRequest: ShamwariRequest = {
    prompt,
    userId: user?._id,
    sessionId,
    maxTurns: maxTurns ?? 10,
  };

  const encoder = new TextEncoder();
  const readableStream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of streamShamwariTask(shamwariRequest)) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
          );
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Shamwari error";
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", content: errorMsg })}\n\n`,
          ),
        );
        controller.close();
      }
    },
  });

  return new Response(readableStream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
});
