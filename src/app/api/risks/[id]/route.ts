import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const risk = await prisma.risk.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && {
          description: body.description,
        }),
        ...(body.likelihood !== undefined && { likelihood: body.likelihood }),
        ...(body.impact !== undefined && { impact: body.impact }),
        ...(body.indicatorsJson !== undefined && {
          indicatorsJson: body.indicatorsJson,
        }),
        ...(body.mitigationsJson !== undefined && {
          mitigationsJson: body.mitigationsJson,
        }),
        ...(body.reviewCadence !== undefined && {
          reviewCadence: body.reviewCadence,
        }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.segmentId !== undefined && { segmentId: body.segmentId }),
      },
    });

    return NextResponse.json(risk);
  } catch (error) {
    console.error("PUT /api/risks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update risk" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await prisma.risk.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/risks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete risk" },
      { status: 500 }
    );
  }
}
