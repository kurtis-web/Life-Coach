import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CreateMilestoneSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateMilestoneSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const milestone = await prisma.milestone.create({
      data: {
        goalId: data.goalId,
        title: data.title,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        successCriteriaJson: data.successCriteriaJson ?? "{}",
        status: data.status,
      },
    });

    return NextResponse.json(milestone, { status: 201 });
  } catch (error) {
    console.error("POST /api/milestones error:", error);
    return NextResponse.json(
      { error: "Failed to create milestone" },
      { status: 500 }
    );
  }
}
