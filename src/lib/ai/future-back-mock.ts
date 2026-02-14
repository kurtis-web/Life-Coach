import type { CoachOutput } from "@/lib/schemas";
import type { CoachContext } from "./coach-service";

// ── Types ──

export interface FutureBackWizardState {
  phase: number; // 0-7
  selectedSegment: { id: string; name: string } | null;
  acceptedGoals: Record<number, { id: string; title: string }>; // keyed by horizon
  acceptedActions: Array<{ id: string; title: string; cadence: string }>;
}

// ── Phase constants ──

const PHASES = {
  SELECT_SEGMENT: 0,
  VISION_20Y: 1,
  DECOMPOSE_10Y: 2,
  DECOMPOSE_5Y: 3,
  DECOMPOSE_3Y: 4,
  DECOMPOSE_1Y: 5,
  GENERATE_ACTIONS: 6,
  SUMMARY: 7,
};

// ── Main entry point ──

export async function futureBackMockResponse(
  userMessage: string,
  context: CoachContext,
  wizardState: FutureBackWizardState
): Promise<CoachOutput> {
  const { phase } = wizardState;

  switch (phase) {
    case PHASES.SELECT_SEGMENT:
      return handleSegmentSelection(userMessage, context, wizardState);
    case PHASES.VISION_20Y:
      return handleVision20Y(userMessage, context, wizardState);
    case PHASES.DECOMPOSE_10Y:
      return handleDecompose(userMessage, context, wizardState, 10);
    case PHASES.DECOMPOSE_5Y:
      return handleDecompose(userMessage, context, wizardState, 5);
    case PHASES.DECOMPOSE_3Y:
      return handleDecompose(userMessage, context, wizardState, 3);
    case PHASES.DECOMPOSE_1Y:
      return handleDecompose(userMessage, context, wizardState, 1);
    case PHASES.GENERATE_ACTIONS:
      return handleActions(userMessage, context, wizardState);
    case PHASES.SUMMARY:
      return handleSummary(wizardState);
    default:
      return emptyResponse("Something went wrong with the wizard state. Try refreshing the page.");
  }
}

// ── Phase handlers ──

function handleSegmentSelection(
  _userMessage: string,
  _context: CoachContext,
  _wizardState: FutureBackWizardState
): CoachOutput {
  // The segment selection is handled by the UI directly, not by the AI.
  // This response is the opening message when the wizard first loads.
  return emptyResponse(
    "Welcome to Future-Back Planning.\n\n" +
    "The idea is simple: start with a vivid picture of where you want to be in 20 years, then work backward to figure out what you'd need to achieve at 10, 5, 3, and 1 year to make that real. Finally, we'll define the daily and weekly actions that drive it all.\n\n" +
    "Select a life segment from the panel above to get started."
  );
}

function handleVision20Y(
  userMessage: string,
  context: CoachContext,
  wizardState: FutureBackWizardState
): CoachOutput {
  const segment = wizardState.selectedSegment;
  if (!segment) {
    return emptyResponse("Please select a segment first.");
  }

  // Check for existing 20yr goal in this segment
  const existing20y = context.goals.find(
    (g) => g.segmentId === segment.id && g.horizon === 20 && g.status === "active"
  );

  if (existing20y && userMessage.trim().length < 10) {
    // First message in this phase — acknowledge existing goal
    return emptyResponse(
      `You already have a 20-year goal for ${segment.name}: "${existing20y.title}"\n\n` +
      "Two options:\n" +
      "  A) Keep it and move on — just say \"keep it\"\n" +
      "  B) Start fresh — describe your new 20-year vision\n\n" +
      "What's it going to be?"
    );
  }

  // Check if the message is too vague (short, no numbers, no specifics)
  const isVague = userMessage.length < 30 && !/\d/.test(userMessage);

  if (isVague) {
    return emptyResponse(
      "That's a start, but it's too vague to build a plan around.\n\n" +
      "Get specific. Good 20-year visions include:\n" +
      "  - Concrete numbers (\"$X net worth\", \"run a company with Y employees\")\n" +
      "  - Measurable outcomes (\"publish 3 books\", \"own 2 properties\")\n" +
      "  - Clear lifestyle markers (\"work 4 days/week from anywhere\", \"fluent in 3 languages\")\n\n" +
      `Where do you see your ${segment.name.toLowerCase()} in 20 years? Be specific.`
    );
  }

  // User gave a solid vision — propose a 20yr goal
  const title = extractGoalTitle(userMessage, 20, segment.name);
  const description = userMessage.trim();

  return {
    proposedUpdates: {
      createGoals: [
        {
          segmentId: segment.id,
          horizon: 20 as 1 | 3 | 5 | 10 | 20,
          title,
          description,
          type: "qual" as const,
          status: "active" as const,
        },
      ],
      updateGoals: [],
      createMilestones: [],
      createActions: [],
      updateRisks: [],
      createRisks: [],
      notes: "20-year vision goal from future-back wizard",
    },
    coachMessage:
      `Here's your 20-year vision captured as a goal.\n\n` +
      `Review the proposed goal below. If it looks right, accept it and we'll move on to your 10-year checkpoint. If not, reject it and describe what you'd change.`,
  };
}

function handleDecompose(
  userMessage: string,
  context: CoachContext,
  wizardState: FutureBackWizardState,
  horizon: number
): CoachOutput {
  const segment = wizardState.selectedSegment;
  if (!segment) return emptyResponse("Please select a segment first.");

  const parentHorizon = horizon === 10 ? 20 : horizon === 5 ? 10 : horizon === 3 ? 5 : 3;
  const parentGoal = wizardState.acceptedGoals[parentHorizon];

  if (!parentGoal) {
    return emptyResponse(`You need to define your ${parentHorizon}-year goal first.`);
  }

  // Check for existing goal at this horizon
  const existingGoal = context.goals.find(
    (g) => g.segmentId === segment.id && g.horizon === horizon && g.status === "active"
  );

  if (existingGoal && userMessage.trim().length < 10) {
    return emptyResponse(
      `You already have a ${horizon}-year goal for ${segment.name}: "${existingGoal.title}"\n\n` +
      "Say \"keep it\" to use it, or describe a new one."
    );
  }

  // Check if vague
  const isVague = userMessage.length < 20 && !/\d/.test(userMessage);

  if (isVague) {
    const promptMap: Record<number, string> = {
      10: `Your 20-year vision is: "${parentGoal.title}"\n\nTo be on track in 10 years, what would need to be true? Think halfway — what's the concrete checkpoint that proves you're on the right path?\n\nInclude numbers or measurable outcomes.`,
      5: `Your 10-year checkpoint is: "${parentGoal.title}"\n\nWhat does the 5-year version look like? This is where the plan starts feeling real — what would you need to have accomplished by then?\n\nBe specific.`,
      3: `Your 5-year plan is: "${parentGoal.title}"\n\nIn 3 years, what's the milestone that sets up the 5-year goal? This should be ambitious but achievable.\n\nWhat concrete outcome would you be proud of in 3 years?`,
      1: `Your 3-year milestone is: "${parentGoal.title}"\n\nWhat can you realistically accomplish in the next 12 months that moves you toward that 3-year target?\n\nThis should be your primary focus. Be honest about what's achievable.`,
    };

    return emptyResponse(promptMap[horizon] ?? "Tell me more about this goal.");
  }

  // Propose a goal at this horizon
  const title = extractGoalTitle(userMessage, horizon, segment.name);
  const description = userMessage.trim();

  const nextHorizonLabel = horizon === 10 ? "5-year plan" : horizon === 5 ? "3-year milestone" : horizon === 3 ? "1-year objective" : "daily/weekly actions";

  return {
    proposedUpdates: {
      createGoals: [
        {
          segmentId: segment.id,
          horizon: horizon as 1 | 3 | 5 | 10 | 20,
          title,
          description,
          type: (horizon <= 3 ? "quant" : "qual") as "quant" | "qual",
          status: "active" as const,
        },
      ],
      updateGoals: [],
      createMilestones: [],
      createActions: [],
      updateRisks: [],
      createRisks: [],
      notes: `${horizon}-year goal from future-back wizard`,
    },
    coachMessage:
      `Here's your ${horizon}-year goal, connected to your ${parentHorizon}-year checkpoint: "${parentGoal.title}"\n\n` +
      `Review and accept to move on to your ${nextHorizonLabel}. Reject if you want to refine it.`,
  };
}

function handleActions(
  userMessage: string,
  _context: CoachContext,
  wizardState: FutureBackWizardState
): CoachOutput {
  const segment = wizardState.selectedSegment;
  if (!segment) return emptyResponse("Please select a segment first.");

  const oneYearGoal = wizardState.acceptedGoals[1];
  if (!oneYearGoal) {
    return emptyResponse("You need to define your 1-year objective first.");
  }

  // If user already has accepted actions, they might be refining
  if (wizardState.acceptedActions.length > 0 && userMessage.trim().length < 10) {
    return emptyResponse(
      `You've already set up ${wizardState.acceptedActions.length} action(s). ` +
      "If you want to add more, describe what you'd like to do. Otherwise, say \"done\" to see your summary."
    );
  }

  // Generate segment-specific actions
  const segmentActions = getSegmentActions(segment.name, oneYearGoal.title, oneYearGoal.id);

  return {
    proposedUpdates: {
      createGoals: [],
      updateGoals: [],
      createMilestones: [],
      createActions: segmentActions,
      updateRisks: [],
      createRisks: [],
      notes: "Actions generated from future-back wizard for 1-year goal",
    },
    coachMessage:
      `Based on your 1-year objective "${oneYearGoal.title}", here are the daily, weekly, and monthly actions that'll drive progress.\n\n` +
      "These are the behaviors that connect your daily life to your 20-year vision. Accept the ones that fit, reject any that don't.\n\n" +
      "Once you've reviewed them all, we'll show you the complete cascade.",
  };
}

function handleSummary(wizardState: FutureBackWizardState): CoachOutput {
  const segment = wizardState.selectedSegment;
  const goals = wizardState.acceptedGoals;
  const actions = wizardState.acceptedActions;

  let summary = `## Future-Back Plan Complete: ${segment?.name ?? "Unknown"}\n\n`;
  summary += "Here's your full cascade:\n\n";

  const horizonLabels: Record<number, string> = {
    20: "20-Year Vision",
    10: "10-Year Checkpoint",
    5: "5-Year Plan",
    3: "3-Year Milestone",
    1: "1-Year Objective",
  };

  for (const h of [20, 10, 5, 3, 1]) {
    const goal = goals[h];
    if (goal) {
      summary += `**${horizonLabels[h]}:** ${goal.title}\n`;
    }
  }

  if (actions.length > 0) {
    summary += "\n**Actions:**\n";
    for (const a of actions) {
      summary += `  - [${a.cadence}] ${a.title}\n`;
    }
  }

  summary += "\nEvery item has been saved to your system. Check the Dashboard and Timeline to see them in context.\n\n";
  summary += "Want to plan another segment? Use the \"Plan Another Segment\" button to start again.";

  return emptyResponse(summary);
}

// ── Helpers ──

function emptyResponse(message: string): CoachOutput {
  return {
    proposedUpdates: {
      createGoals: [],
      updateGoals: [],
      createMilestones: [],
      createActions: [],
      updateRisks: [],
      createRisks: [],
    },
    coachMessage: message,
  };
}

function extractGoalTitle(message: string, horizon: number, segmentName: string): string {
  // Try to extract a clean title from the user's message
  // Take the first sentence or first 80 chars, whichever is shorter
  const firstSentence = message.split(/[.!?\n]/)[0].trim();

  if (firstSentence.length > 0 && firstSentence.length <= 80) {
    return firstSentence;
  }

  if (firstSentence.length > 80) {
    return firstSentence.slice(0, 77) + "...";
  }

  return `${segmentName} ${horizon}Y Goal`;
}

function getSegmentActions(
  segmentName: string,
  _oneYearTitle: string,
  oneYearGoalId: string
): Array<{
  goalId: string;
  title: string;
  cadence: "daily" | "weekly" | "one-time" | "custom";
  status: "active";
}> {
  const name = segmentName.toLowerCase();

  // Segment-specific action templates
  const templates: Record<string, Array<{ title: string; cadence: "daily" | "weekly" | "one-time" | "custom" }>> = {
    financial: [
      { title: "Track all spending for the day", cadence: "daily" },
      { title: "Review budget vs. actuals", cadence: "weekly" },
      { title: "Review investment portfolio allocation", cadence: "weekly" },
      { title: "Update net worth tracker", cadence: "weekly" },
    ],
    finance: [
      { title: "Track all spending for the day", cadence: "daily" },
      { title: "Review budget vs. actuals", cadence: "weekly" },
      { title: "Review investment portfolio allocation", cadence: "weekly" },
      { title: "Update net worth tracker", cadence: "weekly" },
    ],
    career: [
      { title: "Deep work block (2+ hours, no interruptions)", cadence: "daily" },
      { title: "Reach out to one person in your network", cadence: "weekly" },
      { title: "Review career progress against 1-year objective", cadence: "weekly" },
      { title: "Learn or practice a high-value skill (30 min)", cadence: "daily" },
    ],
    health: [
      { title: "Exercise or movement session (30+ min)", cadence: "daily" },
      { title: "Meal prep for the week", cadence: "weekly" },
      { title: "Track sleep quality and duration", cadence: "daily" },
      { title: "Review health metrics and adjust plan", cadence: "weekly" },
    ],
    fitness: [
      { title: "Complete scheduled workout", cadence: "daily" },
      { title: "Meal prep for the week", cadence: "weekly" },
      { title: "Track body metrics (weight, measurements)", cadence: "weekly" },
      { title: "Review workout progress and adjust program", cadence: "weekly" },
    ],
    relationships: [
      { title: "Reach out to one important person", cadence: "daily" },
      { title: "Quality time with partner/family (phone-free)", cadence: "weekly" },
      { title: "Plan a social activity or date", cadence: "weekly" },
    ],
    education: [
      { title: "Study/learn for 30+ minutes", cadence: "daily" },
      { title: "Review notes and consolidate learning", cadence: "weekly" },
      { title: "Practice/apply what you've learned", cadence: "weekly" },
      { title: "Identify next topic or course to pursue", cadence: "weekly" },
    ],
    spiritual: [
      { title: "Meditation or mindfulness practice (15 min)", cadence: "daily" },
      { title: "Journaling/reflection session", cadence: "daily" },
      { title: "Review personal values alignment", cadence: "weekly" },
    ],
    personal: [
      { title: "Morning routine (exercise, reading, planning)", cadence: "daily" },
      { title: "Evening reflection (wins, lessons, gratitude)", cadence: "daily" },
      { title: "Weekly planning session", cadence: "weekly" },
      { title: "Review personal goals progress", cadence: "weekly" },
    ],
  };

  // Find matching template or use default
  const matched = Object.entries(templates).find(([key]) =>
    name.includes(key)
  );

  const actionList = matched
    ? matched[1]
    : [
        { title: `Daily progress check on ${segmentName} goal`, cadence: "daily" as const },
        { title: `Weekly review of ${segmentName} metrics`, cadence: "weekly" as const },
        { title: `Plan next week's ${segmentName} priorities`, cadence: "weekly" as const },
      ];

  return actionList.map((a) => ({
    goalId: oneYearGoalId,
    title: a.title,
    cadence: a.cadence,
    status: "active" as const,
  }));
}
