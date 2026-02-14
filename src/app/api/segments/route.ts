import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const segments = await prisma.segment.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: {
          select: { metrics: true },
        },
      },
    });

    return NextResponse.json(segments);
  } catch (error) {
    console.error("GET /api/segments error:", error);
    return NextResponse.json(
      { error: "Failed to fetch segments" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, sortOrder, icon } = body;

    if (!name) {
      return NextResponse.json(
        { error: "name is required" },
        { status: 400 }
      );
    }

    const segment = await prisma.segment.create({
      data: {
        name,
        sortOrder: sortOrder ?? 0,
        icon: icon ?? "📌",
      },
    });

    return NextResponse.json(segment, { status: 201 });
  } catch (error) {
    console.error("POST /api/segments error:", error);
    return NextResponse.json(
      { error: "Failed to create segment" },
      { status: 500 }
    );
  }
}
