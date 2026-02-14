import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const action = await prisma.action.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.cadence !== undefined && { cadence: body.cadence }),
        ...(body.scheduleJson !== undefined && {
          scheduleJson: body.scheduleJson,
        }),
        ...(body.nextDueAt !== undefined && {
          nextDueAt: body.nextDueAt ? new Date(body.nextDueAt) : null,
        }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.goalId !== undefined && { goalId: body.goalId }),
        ...(body.segmentId !== undefined && { segmentId: body.segmentId }),
      },
    });

    return NextResponse.json(action);
  } catch (error) {
    console.error("PUT /api/actions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update action" },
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

    await prisma.action.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/actions/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete action" },
      { status: 500 }
    );
  }
}
