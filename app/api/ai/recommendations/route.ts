import { NextRequest } from 'next/server';
import { generateRecommendations, PortfolioContext } from '@/lib/api/ai';

export async function POST(request: NextRequest) {
  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      return Response.json(
        { error: 'Anthropic API key not configured' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { context } = body as { context: PortfolioContext };

    if (!context) {
      return Response.json(
        { error: 'Missing portfolio context' },
        { status: 400 }
      );
    }

    const recommendations = await generateRecommendations(context);

    return Response.json({ recommendations });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to generate recommendations';
    console.error('AI Recommendations error:', message);
    return Response.json({ error: message }, { status: 500 });
  }
}
