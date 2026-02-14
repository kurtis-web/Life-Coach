import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    let profile = await prisma.userProfile.findFirst();

    if (!profile) {
      profile = await prisma.userProfile.create({
        data: { displayName: "User" },
      });
    }

    return NextResponse.json(profile);
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { displayName, personalityProfileJson } = body;

    let profile = await prisma.userProfile.findFirst();

    if (!profile) {
      profile = await prisma.userProfile.create({
        data: {
          displayName: displayName ?? "User",
          personalityProfileJson: personalityProfileJson ?? "{}",
        },
      });
    } else {
      const updateData: Record<string, string> = {};
      if (displayName !== undefined) updateData.displayName = displayName;
      if (personalityProfileJson !== undefined)
        updateData.personalityProfileJson = personalityProfileJson;

      profile = await prisma.userProfile.update({
        where: { id: profile.id },
        data: updateData,
      });
    }

    return NextResponse.json(profile);
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
