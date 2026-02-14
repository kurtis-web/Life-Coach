import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCoachResponse } from "@/lib/ai/coach-service";
import type { CoachContext } from "@/lib/ai/coach-service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, mode, wizardState } = body;

    if (!message || typeof message !== "string" || message.trim().length === 0) {
      return NextResponse.json(
        { error: "message is required and must be a non-empty string" },
        { status: 400 }
      );
    }

    // ── Fetch all context data in parallel ──

    const [profile, goals, dailyCheckIns, weeklyCheckIns, risks, actions] =
      await Promise.all([
        prisma.userProfile.findFirst(),
        prisma.goal.findMany({
          where: { status: "active" },
          include: { milestones: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.checkIn.findMany({
          where: { type: "daily" },
          orderBy: { date: "desc" },
          take: 7,
        }),
        prisma.checkIn.findMany({
          where: { type: "weekly" },
          orderBy: { date: "desc" },
          take: 1,
        }),
        prisma.risk.findMany({
          where: { status: { in: ["active", "watch"] } },
          orderBy: { updatedAt: "desc" },
        }),
        prisma.action.findMany({
          where: { status: "active" },
          orderBy: { createdAt: "desc" },
        }),
      ]);

    // Sort risks by exposure descending, take top 5
    const sortedRisks = risks
      .sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact)
      .slice(0, 5);

    // Merge daily + weekly check-ins
    const recentCheckIns = [...dailyCheckIns, ...weeklyCheckIns].map((c) => ({
      id: c.id,
      type: c.type,
      date: c.date.toISOString().slice(0, 10),
      reflectionJson: c.reflectionJson,
    }));

    // Build context
    const context: CoachContext = {
      userProfile: {
        displayName: profile?.displayName ?? "User",
        personalityProfileJson: profile?.personalityProfileJson ?? "{}",
      },
      goals: goals.map((g) => ({
        id: g.id,
        segmentId: g.segmentId,
        horizon: g.horizon,
        title: g.title,
        description: g.description,
        status: g.status,
        milestones: g.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          status: m.status,
          dueDate: m.dueDate?.toISOString().slice(0, 10) ?? null,
        })),
      })),
      recentCheckIns,
      topRisks: sortedRisks.map((r) => ({
        id: r.id,
        segmentId: r.segmentId,
        title: r.title,
        description: r.description,
        likelihood: r.likelihood,
        impact: r.impact,
        status: r.status,
      })),
      currentActions: actions.map((a) => ({
        id: a.id,
        goalId: a.goalId,
        segmentId: a.segmentId,
        title: a.title,
        cadence: a.cadence,
        nextDueAt: a.nextDueAt?.toISOString() ?? null,
        status: a.status,
      })),
    };

    const result = await getCoachResponse(message.trim(), context, mode, wizardState);

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/coach error:", error);
    return NextResponse.json(
      { error: "Failed to get coach response" },
      { status: 500 }
    );
  }
}
