import type { CoachOutput } from "@/lib/schemas";
import type { CoachContext } from "./coach-service";

/**
 * Deterministic mock coach that returns template-based responses
 * when no ANTHROPIC_API_KEY is configured.
 */
export async function mockCoachResponse(
  userMessage: string,
  context: CoachContext
): Promise<CoachOutput> {
  const msg = userMessage.toLowerCase();

  // ── Intent detection ──

  if (matchesIntent(msg, ["goal", "plan", "vision", "20-year", "future", "dream", "aspir"])) {
    return goalPlanningResponse(context);
  }

  if (matchesIntent(msg, ["risk", "threat", "danger", "worried", "afraid", "concern", "exposure"])) {
    return riskReviewResponse(context);
  }

  if (matchesIntent(msg, ["review", "progress", "how am i", "check-in", "summary", "recap", "week"])) {
    return reviewResponse(context);
  }

  if (matchesIntent(msg, ["focus", "priorit", "this week", "today", "next step", "what should"])) {
    return focusResponse(context);
  }

  if (matchesIntent(msg, ["stuck", "help", "don't know", "confused", "lost", "overwhelm", "can't"])) {
    return stuckResponse(context);
  }

  if (matchesIntent(msg, ["action", "habit", "routine", "task", "do"])) {
    return actionResponse(context);
  }

  // ── Default: MI-style clarification ──
  return defaultResponse(context);
}

// ── Helpers ──

function matchesIntent(message: string, keywords: string[]): boolean {
  return keywords.some((kw) => message.includes(kw));
}

function goalPlanningResponse(ctx: CoachContext): CoachOutput {
  const activeGoals = ctx.goals.filter((g) => g.status === "active");
  const segment = ctx.goals.length > 0 ? ctx.goals[0].segmentId : null;

  const message = activeGoals.length === 0
    ? `You have zero goals set up. That's the starting point — not a problem, just a fact.\n\nHere's how future-back planning works: start with where you want to be in 20 years, then reverse-engineer 10yr, 5yr, 3yr, and 1yr milestones. Each layer makes the next one concrete.\n\nI've drafted a starter 20-year goal for you below. Review it, tweak the title to something that actually resonates, and we'll build the cascade from there.\n\nWhat life segment matters most to you right now?`
    : `You've got ${activeGoals.length} active goal${activeGoals.length !== 1 ? "s" : ""}. Let's see if they form a coherent cascade.\n\nA solid plan has goals at multiple horizons (20yr > 10yr > 5yr > 3yr > 1yr) that chain together — the 1-year goal should be a concrete step toward the 3-year goal, and so on.\n\nLooking at what you have:\n${activeGoals.map((g) => `  - "${g.title}" (${g.horizon}yr)`).join("\n")}\n\nAre there gaps in the horizon chain? What does the 20-year version of success look like for you?`;

  const proposedUpdates: CoachOutput["proposedUpdates"] = {
    createGoals: [],
    updateGoals: [],
    createMilestones: [],
    createActions: [],
    updateRisks: [],
    createRisks: [],
  };

  if (activeGoals.length === 0 && segment) {
    proposedUpdates.createGoals = [
      {
        segmentId: segment,
        horizon: 20,
        title: "Define my 20-year north star",
        description: "Draft a vivid picture of where I want to be in 20 years across all life segments.",
        type: "qual",
        status: "active",
      },
    ];
    proposedUpdates.notes = "Starter goal — user should customize the title and description.";
  }

  return { proposedUpdates, coachMessage: message };
}

function riskReviewResponse(ctx: CoachContext): CoachOutput {
  const activeRisks = ctx.topRisks.filter((r) => r.status === "active");

  let message: string;
  if (activeRisks.length === 0) {
    message = `Your risk register is empty. That either means life is perfectly safe — unlikely — or you haven't catalogued what could go wrong.\n\nThink about it: what's the single biggest thing that could derail your most important goal right now? Financial shock? Health issue? Relationship strain? Career disruption?\n\nI've drafted one common risk below. Adjust the likelihood and impact to match your reality.`;
  } else {
    const topRisk = activeRisks[0];
    const exposure = topRisk.likelihood * topRisk.impact;
    message = `You have ${activeRisks.length} active risk${activeRisks.length !== 1 ? "s" : ""}.\n\nTop exposure: "${topRisk.title}" at L=${topRisk.likelihood} x I=${topRisk.impact} = ${exposure}.\n\n${exposure >= 15 ? "That's critical territory. What's your mitigation plan? If you don't have one, that's the next step." : exposure >= 8 ? "That's elevated. Worth reviewing your mitigations this week." : "Manageable for now, but keep monitoring."}\n\nFull risk breakdown:\n${activeRisks.map((r) => `  - "${r.title}" (${r.likelihood}x${r.impact}=${r.likelihood * r.impact})`).join("\n")}\n\nWhich risk feels most urgent to address?`;
  }

  const proposedUpdates: CoachOutput["proposedUpdates"] = {
    createGoals: [],
    updateGoals: [],
    createMilestones: [],
    createActions: [],
    updateRisks: [],
    createRisks: [],
  };

  if (activeRisks.length === 0) {
    proposedUpdates.createRisks = [
      {
        title: "Unplanned financial disruption",
        description: "Job loss, major expense, or income reduction without adequate emergency buffer.",
        likelihood: 2,
        impact: 4,
        reviewCadence: "weekly",
        status: "active",
      },
    ];
    proposedUpdates.notes = "Starter risk — user should adjust likelihood/impact to match their situation.";
  }

  return { proposedUpdates, coachMessage: message };
}

function reviewResponse(ctx: CoachContext): CoachOutput {
  const dailyCheckins = ctx.recentCheckIns.filter((c) => c.type === "daily");
  const weeklyCheckins = ctx.recentCheckIns.filter((c) => c.type === "weekly");

  let message: string;
  if (dailyCheckins.length === 0 && weeklyCheckins.length === 0) {
    message = `No check-in data to review yet. Without data, I'm just guessing.\n\nOption A: Do a daily check-in right now — it takes 2 minutes and gives us real signal.\nOption B: Tell me what happened this week in your own words and I'll help structure it.\n\nRecommended: Option A. Consistent check-ins are the foundation of everything else here.`;
  } else {
    const streak = dailyCheckins.length;
    const moods: number[] = [];
    for (const c of dailyCheckins) {
      try {
        const r = JSON.parse(c.reflectionJson ?? "{}");
        if (typeof r.mood === "number") moods.push(r.mood);
      } catch {
        // skip
      }
    }
    const avgMood = moods.length > 0 ? (moods.reduce((a, b) => a + b, 0) / moods.length).toFixed(1) : "N/A";

    message = `Here's your snapshot:\n\n- Daily check-ins available: ${dailyCheckins.length}\n- Weekly reviews available: ${weeklyCheckins.length}\n- Average mood (recent dailies): ${avgMood}/10\n- Active goals: ${ctx.goals.filter((g) => g.status === "active").length}\n- Active risks: ${ctx.topRisks.filter((r) => r.status === "active").length}\n- Active actions: ${ctx.currentActions.length}\n\n${Number(avgMood) < 5 ? "Your mood trend is below midpoint. That's worth exploring — what's dragging it down?" : "Mood is holding steady."}\n\nWhat part of this picture do you want to dig into?`;
  }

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

function focusResponse(ctx: CoachContext): CoachOutput {
  const activeActions = ctx.currentActions;
  const overdueActions = activeActions.filter((a) => {
    if (!a.nextDueAt) return false;
    return new Date(a.nextDueAt) <= new Date();
  });

  let message: string;
  if (activeActions.length === 0) {
    message = `You have no active actions. That means either everything is done — unlikely — or nothing is broken down into concrete next steps yet.\n\nPick your highest-priority goal and ask yourself: "What's the single smallest thing I could do in the next 24 hours to move this forward?"\n\nTell me which goal, and I'll help draft the action.`;
  } else {
    message = `Current action load: ${activeActions.length} active.\n\n${overdueActions.length > 0 ? `Overdue (${overdueActions.length}):\n${overdueActions.map((a) => `  - "${a.title}"`).join("\n")}\n\nThese are slipping. Options:\n  A) Do one of them right now\n  B) Reschedule with a realistic date\n  C) Drop it if it's no longer relevant\n` : "Nothing overdue — you're current."}\n\nUpcoming:\n${activeActions.filter((a) => a.nextDueAt && new Date(a.nextDueAt) > new Date()).slice(0, 3).map((a) => `  - "${a.title}" (due ${a.nextDueAt})`).join("\n") || "  (no upcoming deadlines set)"}\n\nRecommended: tackle the most impactful overdue item first, or set due dates on actions that don't have them.`;
  }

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

function stuckResponse(ctx: CoachContext): CoachOutput {
  const activeGoals = ctx.goals.filter((g) => g.status === "active");

  let message: string;
  if (activeGoals.length > 0) {
    message = `Feeling stuck is normal — it usually means the next step isn't clear enough, or there's an unspoken tradeoff you haven't resolved.\n\nLet's narrow it down. You have ${activeGoals.length} active goal${activeGoals.length !== 1 ? "s" : ""}:\n${activeGoals.map((g) => `  - "${g.title}" (${g.horizon}yr)`).join("\n")}\n\nTwo questions:\n1. Which of these feels heaviest right now?\n2. What's the specific part that's unclear — the "what", the "how", or the "whether it's worth it"?`;
  } else {
    message = `You're stuck and there are no goals in the system yet. That might be related — without a clear direction, everything feels equally important and nothing gets done.\n\nLet's start simple: forget goals for a second. If you could change exactly one thing about your life in the next 90 days, what would it be?\n\nBe specific. "Be happier" doesn't count. "Sleep 7+ hours 5 nights a week" does.`;
  }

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

function actionResponse(ctx: CoachContext): CoachOutput {
  const activeGoals = ctx.goals.filter((g) => g.status === "active");

  const message = activeGoals.length > 0
    ? `Let's build actions. Good actions are specific, time-bound, and tied to a goal.\n\nYour active goals:\n${activeGoals.map((g) => `  - "${g.title}" (${g.horizon}yr)`).join("\n")}\n\nWhich goal do you want to create actions for? And what cadence makes sense — one-time task, daily habit, or weekly check?`
    : `You want to create actions, but there are no goals to tie them to. Actions without goals are just busy work.\n\nOption A: Create a goal first, then build actions under it.\nOption B: Create a standalone action if it's truly independent.\n\nRecommended: Option A. What outcome are you trying to drive?`;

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

function defaultResponse(ctx: CoachContext): CoachOutput {
  const goalCount = ctx.goals.filter((g) => g.status === "active").length;
  const riskCount = ctx.topRisks.filter((r) => r.status === "active").length;
  const actionCount = ctx.currentActions.length;

  const message = `Got it. Let me make sure I can help effectively.\n\nYour current state: ${goalCount} active goals, ${riskCount} active risks, ${actionCount} active actions.\n\nTo give you something useful, I have two questions:\n1. What's the specific outcome you're looking for from this conversation?\n2. Is there a deadline or decision point driving this?\n\nThe more specific you are, the more direct I can be.`;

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
