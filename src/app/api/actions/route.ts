import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CreateActionSchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const cadence = searchParams.get("cadence");

    const where: Record<string, string> = {};
    if (status) where.status = status;
    if (cadence) where.cadence = cadence;

    const actions = await prisma.action.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(actions);
  } catch (error) {
    console.error("GET /api/actions error:", error);
    return NextResponse.json(
      { error: "Failed to fetch actions" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const action = await prisma.action.create({
      data: {
        goalId: data.goalId ?? null,
        segmentId: data.segmentId ?? null,
        title: data.title,
        cadence: data.cadence,
        scheduleJson: data.scheduleJson ?? "{}",
        nextDueAt: data.nextDueAt ? new Date(data.nextDueAt) : null,
        status: data.status,
      },
    });

    return NextResponse.json(action, { status: 201 });
  } catch (error) {
    console.error("POST /api/actions error:", error);
    return NextResponse.json(
      { error: "Failed to create action" },
      { status: 500 }
    );
  }
}
