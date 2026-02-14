import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Check if already seeded
  const existingSegments = await prisma.segment.count();
  if (existingSegments > 0) {
    console.log("Database already seeded. Skipping.");
    return;
  }

  // ── User Profile ──
  await prisma.userProfile.create({
    data: {
      displayName: null,
      personalityProfileJson: JSON.stringify({
        coachingStyle: "blunt-autonomy",
        notes: "Direct, numbers-first, options + tradeoffs, no shame.",
      }),
    },
  });

  // ── Segments ──
  const segments = [
    { name: "Financial", sortOrder: 1, icon: "💰" },
    { name: "Career", sortOrder: 2, icon: "💼" },
    { name: "Style", sortOrder: 3, icon: "👔" },
    { name: "Vehicles", sortOrder: 4, icon: "🚗" },
    { name: "Real Estate", sortOrder: 5, icon: "🏠" },
    { name: "Family", sortOrder: 6, icon: "👨‍👩‍👧‍👦" },
    { name: "Fitness & Health", sortOrder: 7, icon: "💪" },
    { name: "Schedule & Routine", sortOrder: 8, icon: "📅" },
    { name: "Threats", sortOrder: 9, icon: "⚠️" },
  ];

  const createdSegments: Record<string, string> = {};
  for (const seg of segments) {
    const created = await prisma.segment.create({ data: seg });
    createdSegments[seg.name] = created.id;
  }

  // ── Metric Definitions ──
  const metrics = [
    { name: "Net worth", unit: "$", type: "number", direction: "higherBetter", segment: "Financial" },
    { name: "Savings rate", unit: "%", type: "number", direction: "higherBetter", segment: "Financial" },
    { name: "Workouts per week", unit: "sessions", type: "number", direction: "higherBetter", segment: "Fitness & Health" },
    { name: "Sleep duration", unit: "hours", type: "number", direction: "higherBetter", segment: "Fitness & Health" },
    { name: "Calendar blocks (planned vs completed)", unit: "%", type: "number", direction: "higherBetter", segment: "Schedule & Routine" },
    { name: "Drinking and drug consumption", unit: "days", type: "number", direction: "lowerBetter", segment: "Fitness & Health" },
    { name: "Subjective mood", unit: "/10", type: "scale", direction: "higherBetter", segment: null },
    { name: "Relationship fitness", unit: "/10", type: "scale", direction: "higherBetter", segment: "Family" },
  ];

  for (const m of metrics) {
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

  // ── Default Risks (Threats) ──
  const threats = [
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

  for (const threat of threats) {
    await prisma.risk.create({
      data: {
        ...threat,
        segmentId: createdSegments["Threats"],
        reviewCadence: "weekly",
        status: "active",
      },
    });
  }

  console.log("Seed complete: segments, metrics, and default risks created.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
