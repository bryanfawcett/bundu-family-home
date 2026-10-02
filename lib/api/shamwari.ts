import { query } from "@anthropic-ai/claude-agent-sdk";
import type { Options } from "@anthropic-ai/claude-agent-sdk";
import { logger } from "@/lib/utils/logger";

/**
 * Shamwari — Mukoko Home's agentic AI assistant.
 *
 * Uses the Claude Agent SDK for deep agentic workflows:
 * - Email reading and summarisation
 * - Task management and automation
 * - Portfolio research and analysis
 * - Web research and information gathering
 *
 * For lightweight chat and portfolio recommendations, use lib/api/ai.ts
 * which calls the Claude API directly (lower latency, lower cost).
 */

const SHAMWARI_SYSTEM_PROMPT = `You are Shamwari, the AI assistant for Mukoko Home — a smart home platform by Nyuchi Africa.

Your name means "friend" in Shona. You embody the Ubuntu philosophy: "I am because we are."

You help families by:
- Reading and summarising emails
- Managing to-do lists and calendars
- Providing portfolio advice and market research
- Answering questions with web research
- Taking actions on behalf of users when asked

Guidelines:
- Be warm, concise, and direct
- Reference specific data when available
- Explain your reasoning when recommending actions
- Never make guarantees about financial performance
- Respect privacy — don't share user data across households
- When you can't do something, say so honestly and suggest alternatives
- Use plain language, avoid jargon unless the user is technical`;

export interface ShamwariRequest {
  prompt: string;
  userId?: string;
  sessionId?: string;
  maxTurns?: number;
  tools?: string[];
}

export interface ShamwariResult {
  result: string;
  sessionId: string;
  durationMs: number;
  totalCostUsd: number;
  numTurns: number;
}

export interface ShamwariStreamEvent {
  type: "text" | "tool_use" | "result" | "error";
  content: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Run a Shamwari agentic task to completion.
 * Returns the final result. Use for background tasks like email processing.
 */
export async function runShamwariTask(
  request: ShamwariRequest,
): Promise<ShamwariResult> {
  const options: Options = {
    model: "claude-sonnet-4-6",
    systemPrompt: SHAMWARI_SYSTEM_PROMPT,
    maxTurns: request.maxTurns ?? 10,
    permissionMode: "plan",
    allowedTools: request.tools ?? [
      "WebSearch",
      "WebFetch",
      "Read",
      "Glob",
      "Grep",
    ],
    ...(request.sessionId && { resume: request.sessionId }),
  };

  const q = query({ prompt: request.prompt, options });

  let result: ShamwariResult | null = null;

  for await (const message of q) {
    if (message.type === "result") {
      if (message.subtype === "success") {
        result = {
          result: message.result,
          sessionId: message.session_id,
          durationMs: message.duration_ms,
          totalCostUsd: message.total_cost_usd,
          numTurns: message.num_turns,
        };
      } else {
        const errorMsg =
          "errors" in message
            ? (message.errors as string[]).join("; ")
            : "Unknown error";
        logger.error("Shamwari task failed", undefined, {
          subtype: message.subtype,
          errors: errorMsg,
        });
        throw new Error(`Shamwari task failed: ${errorMsg}`);
      }
    }
  }

  if (!result) {
    throw new Error("Shamwari task completed without a result");
  }

  return result;
}

/**
 * Stream Shamwari responses as Server-Sent Events.
 * Use for interactive chat where the user sees progress in real time.
 */
export async function* streamShamwariTask(
  request: ShamwariRequest,
): AsyncGenerator<ShamwariStreamEvent> {
  const options: Options = {
    model: "claude-sonnet-4-6",
    systemPrompt: SHAMWARI_SYSTEM_PROMPT,
    maxTurns: request.maxTurns ?? 10,
    permissionMode: "plan",
    allowedTools: request.tools ?? [
      "WebSearch",
      "WebFetch",
      "Read",
      "Glob",
      "Grep",
    ],
    includePartialMessages: true,
    ...(request.sessionId && { resume: request.sessionId }),
  };

  const q = query({ prompt: request.prompt, options });

  for await (const message of q) {
    if (message.type === "assistant") {
      // Extract text content from the assistant message
      const content = message.message.content;
      if (Array.isArray(content)) {
        for (const block of content) {
          if (typeof block === "object" && "type" in block) {
            if (block.type === "text" && "text" in block) {
              yield {
                type: "text",
                content: block.text as string,
                sessionId: message.session_id,
              };
            } else if (block.type === "tool_use" && "name" in block) {
              yield {
                type: "tool_use",
                content: `Using tool: ${block.name}`,
                sessionId: message.session_id,
                metadata: {
                  tool: block.name,
                  input: "input" in block ? block.input : undefined,
                },
              };
            }
          }
        }
      }
    } else if (message.type === "result") {
      if (message.subtype === "success") {
        yield {
          type: "result",
          content: message.result,
          sessionId: message.session_id,
          metadata: {
            durationMs: message.duration_ms,
            totalCostUsd: message.total_cost_usd,
            numTurns: message.num_turns,
          },
        };
      } else {
        const errorMsg =
          "errors" in message
            ? (message.errors as string[]).join("; ")
            : "Unknown error";
        yield {
          type: "error",
          content: errorMsg,
          sessionId: message.session_id,
        };
      }
    }
  }
}
