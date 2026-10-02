import Anthropic from "@anthropic-ai/sdk";
import { Holding } from "@/lib/stores/portfolio-store";
import {
  PortfolioMetrics,
  SectorAllocation,
} from "@/lib/utils/portfolio-calculator";
import { logger } from "@/lib/utils/logger";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface PortfolioContext {
  holdings: Holding[];
  metrics: PortfolioMetrics;
  sectorAllocation: SectorAllocation[];
}

function buildPortfolioSummary(context: PortfolioContext): string {
  const { holdings, metrics, sectorAllocation } = context;

  const holdingsSummary = holdings
    .map(
      (h) =>
        `- ${h.ticker}: ${h.quantity.toFixed(2)} shares @ $${h.avgCost.toFixed(2)} avg cost, ` +
        `current $${h.currentPrice.toFixed(2)}, value $${h.marketValue.toFixed(2)}, ` +
        `return ${h.totalReturnPercent >= 0 ? "+" : ""}${h.totalReturnPercent.toFixed(1)}% ($${h.totalReturn.toFixed(2)}), ` +
        `dividends $${h.dividends.toFixed(2)}`,
    )
    .join("\n");

  const sectorSummary = sectorAllocation
    .map(
      (s) =>
        `- ${s.sector}: ${s.percent.toFixed(1)}% ($${s.value.toFixed(2)}) [${s.tickers.join(", ")}]`,
    )
    .join("\n");

  return `
PORTFOLIO SUMMARY:
Total Value: $${metrics.totalValue.toFixed(2)}
Total Cost: $${metrics.totalCost.toFixed(2)}
Total Gain: ${metrics.totalGainPercent >= 0 ? "+" : ""}${metrics.totalGainPercent.toFixed(2)}% ($${metrics.totalGain.toFixed(2)})
Total Return (incl. dividends): ${metrics.totalReturnPercent >= 0 ? "+" : ""}${metrics.totalReturnPercent.toFixed(2)}% ($${metrics.totalReturn.toFixed(2)})
Total Dividends: $${metrics.totalDividends.toFixed(2)}
Number of Positions: ${holdings.length}

HOLDINGS:
${holdingsSummary}

SECTOR ALLOCATION:
${sectorSummary}
`.trim();
}

const SYSTEM_PROMPT = `You are Shamwari, the portfolio advisor for Mukoko Home — a smart home platform by Nyuchi Africa.

Your name means "friend" in Shona. You provide insightful, actionable investment analysis and recommendations.

Guidelines:
- Be concise and direct. Use bullet points for clarity.
- Reference specific tickers and numbers from the portfolio data.
- When recommending actions, explain the reasoning.
- Consider diversification, risk management, and the user's existing positions.
- Note: This is a personal/family portfolio. Be mindful of tax implications.
- Use USD values. Format numbers clearly.
- If asked about something outside the portfolio data, say so honestly.
- Never make guarantees about future performance.
- Keep responses focused and under 500 words unless more detail is needed.`;

export async function generateChatResponse(
  message: string,
  context: PortfolioContext,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>,
) {
  const portfolioSummary = buildPortfolioSummary(context);

  const messages: Array<{ role: "user" | "assistant"; content: string }> = [
    ...conversationHistory,
    { role: "user", content: message },
  ];

  return anthropic.messages.stream({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
      {
        type: "text",
        text: portfolioSummary,
      },
    ],
    messages,
  });
}

export async function generateRecommendations(context: PortfolioContext) {
  const portfolioSummary = buildPortfolioSummary(context);

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
      {
        type: "text",
        text: portfolioSummary,
      },
    ],
    messages: [
      {
        role: "user",
        content: `Analyze this portfolio and provide 3-5 actionable recommendations. For each recommendation, provide:
1. A short title (under 10 words)
2. A brief description (1-2 sentences)
3. A specific action to take
4. Priority: high, medium, or low
5. Type: opportunity, risk, rebalance, or action

Format your response as JSON array:
[{ "title": "...", "description": "...", "action": "...", "priority": "...", "type": "..." }]

Return ONLY the JSON array, no other text.`,
      },
    ],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  try {
    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return [];
  } catch {
    logger.error("Failed to parse AI recommendations", undefined, {
      rawText: text,
    });
    return [];
  }
}
