import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { CreateRiskSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const risks = await prisma.risk.findMany({
      orderBy: [{ likelihood: "desc" }, { impact: "desc" }],
    });

    // Sort by exposure (likelihood * impact) descending
    risks.sort((a, b) => b.likelihood * b.impact - a.likelihood * a.impact);

    return NextResponse.json(risks);
  } catch (error) {
    console.error("GET /api/risks error:", error);
    return NextResponse.json(
      { error: "Failed to fetch risks" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = CreateRiskSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const risk = await prisma.risk.create({
      data: {
        segmentId: data.segmentId ?? null,
        title: data.title,
        description: data.description ?? "",
        likelihood: data.likelihood,
        impact: data.impact,
        indicatorsJson: data.indicatorsJson ?? "[]",
        mitigationsJson: data.mitigationsJson ?? "[]",
        reviewCadence: data.reviewCadence,
        status: data.status,
      },
    });

    return NextResponse.json(risk, { status: 201 });
  } catch (error) {
    console.error("POST /api/risks error:", error);
    return NextResponse.json(
      { error: "Failed to create risk" },
      { status: 500 }
    );
  }
}
