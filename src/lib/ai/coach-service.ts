import { CoachOutputSchema, type CoachOutput } from "@/lib/schemas";
import { buildCoachPrompt, buildFutureBackPrompt } from "./prompt-builder";
import { mockCoachResponse } from "./mock-coach";
import { futureBackMockResponse } from "./future-back-mock";
import type { FutureBackWizardState } from "./future-back-mock";

// ── Types ──

export interface CoachContext {
  userProfile: {
    displayName: string | null;
    personalityProfileJson: string | null;
  };
  goals: Array<{
    id: string;
    segmentId: string;
    horizon: number;
    title: string;
    description: string;
    status: string;
    milestones: Array<{
      id: string;
      title: string;
      status: string;
      dueDate?: string | null;
    }>;
  }>;
  recentCheckIns: Array<{
    id: string;
    type: string;
    date: string;
    reflectionJson: string;
  }>;
  topRisks: Array<{
    id: string;
    segmentId: string | null;
    title: string;
    description: string;
    likelihood: number;
    impact: number;
    status: string;
  }>;
  currentActions: Array<{
    id: string;
    goalId: string | null;
    segmentId: string | null;
    title: string;
    cadence: string;
    nextDueAt: string | null;
    status: string;
  }>;
}

// ── Main entry point ──

export async function getCoachResponse(
  userMessage: string,
  context: CoachContext,
  mode?: string,
  wizardState?: unknown
): Promise<CoachOutput> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (mode === "future-back") {
    const ws = wizardState as FutureBackWizardState;
    if (!apiKey) {
      return futureBackMockResponse(userMessage, context, ws);
    }
    return callClaude(userMessage, context, apiKey, buildFutureBackPrompt(context, ws));
  }

  if (!apiKey) {
    return mockCoachResponse(userMessage, context);
  }

  return callClaude(userMessage, context, apiKey);
}

// ── Claude integration ──

async function callClaude(
  userMessage: string,
  context: CoachContext,
  apiKey: string,
  systemPromptOverride?: string
): Promise<CoachOutput> {
  // Dynamic import so the module doesn't fail at build time if the SDK
  // isn't installed or the key isn't present.
  const { default: Anthropic } = await import("@anthropic-ai/sdk");

  const client = new Anthropic({ apiKey });
  const systemPrompt = systemPromptOverride ?? buildCoachPrompt(context);

  // First attempt
  const firstResponse = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const firstText = extractText(firstResponse);
  const firstParse = safeParseCoachOutput(firstText);

  if (firstParse.success) {
    return firstParse.data;
  }

  // Retry with fix-JSON prompt
  const retryResponse = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: systemPrompt,
    messages: [
      { role: "user", content: userMessage },
      { role: "assistant", content: firstText },
      {
        role: "user",
        content: `Your previous response was not valid JSON matching the required schema. The parse error was:\n\n${firstParse.error}\n\nPlease respond again with ONLY valid JSON matching the exact schema specified in the system prompt. No markdown, no code fences, no explanation — just the JSON object.`,
      },
    ],
  });

  const retryText = extractText(retryResponse);
  const retryParse = safeParseCoachOutput(retryText);

  if (retryParse.success) {
    return retryParse.data;
  }

  // Both attempts failed — return error in coachMessage
  return {
    proposedUpdates: {
      createGoals: [],
      updateGoals: [],
      createMilestones: [],
      createActions: [],
      updateRisks: [],
      createRisks: [],
    },
    coachMessage:
      "I had trouble formatting my response. Here's what I tried to say:\n\n" +
      firstText,
  };
}

// ── Helpers ──

function extractText(response: { content: Array<{ type: string; text?: string }> }): string {
  const textBlock = response.content.find((b) => b.type === "text");
  return textBlock?.text ?? "";
}

function safeParseCoachOutput(
  text: string
): { success: true; data: CoachOutput } | { success: false; error: string } {
  try {
    // Strip markdown code fences if the model wrapped the JSON
    let cleaned = text.trim();
    if (cleaned.startsWith("```")) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    }

    const parsed = JSON.parse(cleaned);
    const result = CoachOutputSchema.safeParse(parsed);

    if (result.success) {
      return { success: true, data: result.data };
    }

    return {
      success: false,
      error: JSON.stringify(result.error.flatten(), null, 2),
    };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Unknown JSON parse error",
    };
  }
}
