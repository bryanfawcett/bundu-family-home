import { NextRequest } from 'next/server';
import { generateChatResponse, PortfolioContext } from '@/lib/api/ai';

export async function POST(request: NextRequest) {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return Response.json(
        { error: 'Anthropic API key not configured' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { message, context, history } = body as {
      message: string;
      context: PortfolioContext;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    };

    if (!message || !context) {
      return Response.json(
        { error: 'Missing message or context' },
        { status: 400 }
      );
    }

    const stream = await generateChatResponse(
      message,
      context,
      history || []
    );

    // Return as streaming response
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`)
              );
            }
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Stream error';
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: errorMsg })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to process chat';
    console.error('AI Chat error:', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
