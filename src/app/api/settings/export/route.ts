import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const [
      profiles,
      segments,
      metrics,
      goals,
      milestones,
      actions,
      checkIns,
      risks,
    ] = await Promise.all([
      prisma.userProfile.findMany(),
      prisma.segment.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.metricDefinition.findMany({ orderBy: { name: "asc" } }),
      prisma.goal.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.milestone.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.action.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.checkIn.findMany({ orderBy: { date: "desc" } }),
      prisma.risk.findMany({ orderBy: { createdAt: "desc" } }),
    ]);

    const exportData = {
      exportedAt: new Date().toISOString(),
      version: "1.0",
      data: {
        profiles,
        segments,
        metrics,
        goals,
        milestones,
        actions,
        checkIns,
        risks,
      },
    };

    return NextResponse.json(exportData, {
      headers: {
        "Content-Disposition": `attachment; filename="lifeos-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error) {
    console.error("GET /api/settings/export error:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 }
    );
  }
}
