import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const segmentId = searchParams.get("segmentId");

    const where: Record<string, string> = {};
    if (segmentId) where.segmentId = segmentId;

    const metrics = await prisma.metricDefinition.findMany({
      where,
      orderBy: { name: "asc" },
    });

    return NextResponse.json(metrics);
  } catch (error) {
    console.error("GET /api/metrics error:", error);
    return NextResponse.json(
      { error: "Failed to fetch metrics" },
      { status: 500 }
    );
  }
}
