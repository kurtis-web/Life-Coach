import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// ── Seed data (inlined from prisma/seed.ts) ──

const SEED_SEGMENTS = [
  { name: "Financial", sortOrder: 1, icon: "\u{1F4B0}" },
  { name: "Career", sortOrder: 2, icon: "\u{1F4BC}" },
  { name: "Style", sortOrder: 3, icon: "\u{1F454}" },
  { name: "Vehicles", sortOrder: 4, icon: "\u{1F697}" },
  { name: "Real Estate", sortOrder: 5, icon: "\u{1F3E0}" },
  { name: "Family", sortOrder: 6, icon: "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}" },
  { name: "Fitness & Health", sortOrder: 7, icon: "\u{1F4AA}" },
  { name: "Schedule & Routine", sortOrder: 8, icon: "\u{1F4C5}" },
  { name: "Threats", sortOrder: 9, icon: "\u26A0\uFE0F" },
];

const SEED_METRICS = [
  { name: "Net worth", unit: "$", type: "number", direction: "higherBetter", segment: "Financial" },
  { name: "Savings rate", unit: "%", type: "number", direction: "higherBetter", segment: "Financial" },
  { name: "Workouts per week", unit: "sessions", type: "number", direction: "higherBetter", segment: "Fitness & Health" },
  { name: "Sleep duration", unit: "hours", type: "number", direction: "higherBetter", segment: "Fitness & Health" },
  { name: "Calendar blocks (planned vs completed)", unit: "%", type: "number", direction: "higherBetter", segment: "Schedule & Routine" },
  { name: "Drinking and drug consumption", unit: "days", type: "number", direction: "lowerBetter", segment: "Fitness & Health" },
  { name: "Subjective mood", unit: "/10", type: "scale", direction: "higherBetter", segment: null },
  { name: "Relationship fitness", unit: "/10", type: "scale", direction: "higherBetter", segment: "Family" },
];

const SEED_THREATS = [
  {
    title: "Too much social media use",
    description: "Excessive screen time on social platforms reducing productivity and mental clarity.",
    likelihood: 4,
    impact: 3,
    indicatorsJson: JSON.stringify(["Screen time >2hr/day", "Checking phone first thing AM", "Doom scrolling before bed"]),
    mitigationsJson: JSON.stringify(["App time limits", "Phone-free mornings", "Delete apps from phone, use browser only"]),
  },
  {
    title: "Too much alcohol consumption",
    description: "Drinking patterns that reduce performance, sleep quality, and long-term health.",
    likelihood: 3,
    impact: 4,
    indicatorsJson: JSON.stringify(["Drinking >3 days/week", "Drinking alone", "Using alcohol to manage stress"]),
    mitigationsJson: JSON.stringify(["Track consumption daily", "Set weekly drink limit", "Find alternative stress outlets"]),
  },
  {
    title: "Lack of sleep",
    description: "Consistently getting less than 7 hours, degrading cognitive performance and health.",
    likelihood: 4,
    impact: 4,
    indicatorsJson: JSON.stringify(["<7hr average", "Caffeine dependency", "Afternoon energy crashes"]),
    mitigationsJson: JSON.stringify(["Fixed bedtime routine", "No screens 1hr before bed", "Track sleep duration daily"]),
  },
  {
    title: "Poor diet",
    description: "Relying on processed food, insufficient protein, irregular meals.",
    likelihood: 3,
    impact: 3,
    indicatorsJson: JSON.stringify(["Fast food >3x/week", "Skipping meals", "Low energy levels"]),
    mitigationsJson: JSON.stringify(["Meal prep Sundays", "Track protein intake", "Stock healthy snacks"]),
  },
  {
    title: "Bad spending habits",
    description: "Impulsive purchases, lifestyle creep, no budget adherence.",
    likelihood: 3,
    impact: 4,
    indicatorsJson: JSON.stringify(["Savings rate <20%", "Unplanned purchases >$200/mo", "No monthly budget review"]),
    mitigationsJson: JSON.stringify(["24hr rule for purchases >$100", "Monthly budget review", "Automate savings transfers"]),
  },
];

export async function POST() {
  try {
    // ── Delete all data (order matters for foreign key constraints) ──
    await prisma.checkIn.deleteMany();
    await prisma.milestone.deleteMany();
    await prisma.action.deleteMany();
    await prisma.goal.deleteMany();
    await prisma.risk.deleteMany();
    await prisma.metricDefinition.deleteMany();
    await prisma.segment.deleteMany();
    await prisma.userProfile.deleteMany();

    // ── Re-seed: Profile ──
    await prisma.userProfile.create({
      data: {
        displayName: null,
        personalityProfileJson: JSON.stringify({
          coachingStyle: "blunt-autonomy",
          notes: "Direct, numbers-first, options + tradeoffs, no shame.",
        }),
      },
    });

    // ── Re-seed: Segments ──
    const createdSegments: Record<string, string> = {};
    for (const seg of SEED_SEGMENTS) {
      const created = await prisma.segment.create({ data: seg });
      createdSegments[seg.name] = created.id;
    }

    // ── Re-seed: Metrics ──
    for (const m of SEED_METRICS) {
      await prisma.metricDefinition.create({
        data: {
          name: m.name,
          unit: m.unit,
          type: m.type,
          direction: m.direction,
          segmentId: m.segment ? createdSegments[m.segment] : null,
        },
      });
    }

    // ── Re-seed: Threats ──
    for (const threat of SEED_THREATS) {
      await prisma.risk.create({
        data: {
          ...threat,
          segmentId: createdSegments["Threats"],
          reviewCadence: "weekly",
          status: "active",
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "All data reset and re-seeded successfully.",
    });
  } catch (error) {
    console.error("POST /api/settings/reset error:", error);
    return NextResponse.json(
      { error: "Failed to reset data" },
      { status: 500 }
    );
  }
}
