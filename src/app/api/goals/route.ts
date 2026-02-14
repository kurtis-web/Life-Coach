import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CreateGoalSchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const segmentId = searchParams.get("segmentId");
    const horizon = searchParams.get("horizon");

    const where: Record<string, unknown> = {};
    if (segmentId) where.segmentId = segmentId;
    if (horizon) where.horizon = parseInt(horizon, 10);

    const goals = await prisma.goal.findMany({
      where,
      include: {
        milestones: true,
        actions: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(goals);
  } catch (error) {
    console.error("GET /api/goals error:", error);
    return NextResponse.json(
      { error: "Failed to fetch goals" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateGoalSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const goal = await prisma.goal.create({
      data: parsed.data,
    });

    return NextResponse.json(goal, { status: 201 });
  } catch (error) {
    console.error("POST /api/goals error:", error);
    return NextResponse.json(
      { error: "Failed to create goal" },
      { status: 500 }
    );
  }
}
