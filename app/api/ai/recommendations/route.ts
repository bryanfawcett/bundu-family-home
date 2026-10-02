import { NextRequest } from "next/server";
import { generateRecommendations, PortfolioContext } from "@/lib/api/ai";
import { withApiHandler } from "@/lib/api/with-api-handler";

export const POST = withApiHandler(async (request: NextRequest) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Anthropic API key not configured" },
      { status: 503 },
    );
  }

  const body = await request.json();
  const { context } = body as { context: PortfolioContext };

  if (!context) {
    return Response.json(
      { error: "Missing portfolio context" },
      { status: 400 },
    );
  }

  const recommendations = await generateRecommendations(context);

  return Response.json({ recommendations });
});
