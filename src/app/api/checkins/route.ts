import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { DailyCheckInSchema, WeeklyReviewSchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type");
    const limit = parseInt(searchParams.get("limit") ?? "7", 10);

    const where: Record<string, string> = {};
    if (type) where.type = type;

    const checkins = await prisma.checkIn.findMany({
      where,
      orderBy: { date: "desc" },
      take: limit,
    });

    return NextResponse.json(checkins);
  } catch (error) {
    console.error("GET /api/checkins error:", error);
    return NextResponse.json(
      { error: "Failed to fetch check-ins" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type } = body;

    if (!type || (type !== "daily" && type !== "weekly")) {
      return NextResponse.json(
        { error: "type must be 'daily' or 'weekly'" },
        { status: 400 }
      );
    }

    if (type === "daily") {
      const parsed = DailyCheckInSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten() },
          { status: 400 }
        );
      }

      const data = parsed.data;
      const checkin = await prisma.checkIn.create({
        data: {
          type: "daily",
          date: new Date(data.date),
          metricEntriesJson: JSON.stringify(data.metrics),
          reflectionJson: JSON.stringify({
            mood: data.mood,
            win: data.win,
            miss: data.miss,
            nextStep: data.nextStep,
            notes: data.notes ?? "",
          }),
        },
      });

      return NextResponse.json(checkin, { status: 201 });
    }

    // weekly
    const parsed = WeeklyReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const checkin = await prisma.checkIn.create({
      data: {
        type: "weekly",
        date: new Date(data.date),
        metricEntriesJson: JSON.stringify(data.metrics),
        reflectionJson: JSON.stringify({
          whatWorked: data.whatWorked,
          whatDidnt: data.whatDidnt,
          priorities: data.priorities,
          risksReviewed: data.risksReviewed ?? [],
          notes: data.notes ?? "",
        }),
      },
    });

    return NextResponse.json(checkin, { status: 201 });
  } catch (error) {
    console.error("POST /api/checkins error:", error);
    return NextResponse.json(
      { error: "Failed to create check-in" },
      { status: 500 }
    );
  }
}
