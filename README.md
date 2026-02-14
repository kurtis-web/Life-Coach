# LifeOS Coach

A personal life operating system built with Next.js. Define 20-year visions, cascade goals backward into actionable plans, track daily metrics, identify risks, and get blunt AI coaching powered by Claude.

> Your life, engineered.

![Screenshot placeholder](https://via.placeholder.com/1200x600/0a0a0a/ededed?text=LifeOS+Coach)

## Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router)
- **Language**: TypeScript 5.9
- **Database**: SQLite via [Prisma](https://www.prisma.io/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **AI**: [Anthropic Claude](https://www.anthropic.com/) (via `@anthropic-ai/sdk`)
- **Validation**: [Zod](https://zod.dev/)
- **Runtime**: Node.js 18+

## Prerequisites

- Node.js 18 or later
- npm

## Setup

```bash
cd lifeos-coach
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

The app will be running at [http://localhost:3000](http://localhost:3000).

Or use the one-liner:

```bash
npm run setup && npm run dev
```

## Enabling the AI Coach

The AI coach requires an Anthropic API key. Create a `.env.local` file in the project root:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Get your API key at [console.anthropic.com](https://console.anthropic.com/). Restart the dev server after adding the key. Without the key, the coach page will use a mock fallback.

## Core Features

- **Future-back planning** -- 5 fixed horizons (20/10/5/3/1 year) for cascading goals from vision to execution
- **Life segments** -- Organize goals, metrics, and risks across customizable life areas (Financial, Career, Health, etc.)
- **Goal tracking** -- Quantitative and qualitative goals with milestones and linked actions
- **Daily check-ins** -- Log metrics, mood, wins, misses, and next steps every day
- **Weekly reviews** -- Reflect on what worked, what didn't, and set priorities for the week ahead
- **Risk register** -- Track threats with likelihood/impact scoring, indicators, mitigations, and a 5x5 risk matrix
- **AI coach** -- Chat with Claude for goal planning, risk assessment, and accountability. Proposed changes are shown as a diff you can accept or reject.
- **Data export/import** -- Export all data as JSON; reset to defaults when needed
- **Onboarding wizard** -- Guided setup for new users: name, segments, 20-year vision, threats

## Routes Overview

### Pages

| Route | Description |
|---|---|
| `/dashboard` | Overview with segment cards, stats, and quick actions |
| `/timeline` | Future-back goal timeline across all 5 horizons |
| `/segment/[id]` | Detailed view of a single life segment |
| `/checkin/daily` | Daily check-in form (metrics, mood, reflection) |
| `/review/weekly` | Weekly review form (priorities, reflection) |
| `/coach` | AI coach chat interface with proposed-change diffs |
| `/risks` | Risk register with table/card views and 5x5 matrix |
| `/settings` | Profile, segments, metrics, horizons, AI config, data management |
| `/onboarding` | Multi-step onboarding wizard for new users |

### API Routes

| Route | Methods | Description |
|---|---|---|
| `/api/profile` | GET, PUT | User profile and personality settings |
| `/api/segments` | GET, POST | Life segments (CRUD) |
| `/api/goals` | GET, POST | Goals with filtering by segment and horizon |
| `/api/goals/[id]` | GET, PUT, DELETE | Individual goal operations |
| `/api/milestones` | POST | Create milestones for goals |
| `/api/milestones/[id]` | PUT, DELETE | Update/delete milestones |
| `/api/actions` | GET, POST | Actions with filtering by status and cadence |
| `/api/actions/[id]` | PUT, DELETE | Update/delete actions |
| `/api/checkins` | GET, POST | Daily and weekly check-ins |
| `/api/metrics` | GET | Metric definitions |
| `/api/risks` | GET, POST | Risk register |
| `/api/risks/[id]` | GET, PUT, DELETE | Individual risk operations |
| `/api/coach` | POST | AI coach endpoint (sends context, returns structured JSON) |
| `/api/settings/export` | GET | Export all data as JSON |
| `/api/settings/reset` | POST | Delete all data and re-seed defaults |

## Data Model Overview

```
UserProfile
  - displayName, personalityProfileJson

Segment (Financial, Career, Health, ...)
  - name, icon, sortOrder
  - has many: Goals, Metrics, Actions, Risks

MetricDefinition
  - name, unit, type (number/boolean/scale/text), direction
  - belongs to: Segment (optional)

Goal
  - title, description, horizon (1/3/5/10/20), type (quant/qual), status
  - belongs to: Segment
  - has many: Milestones, Actions

Milestone
  - title, dueDate, status (pending/in_progress/done)
  - belongs to: Goal

Action
  - title, cadence (one-time/daily/weekly/custom), nextDueAt, status
  - belongs to: Goal (optional), Segment (optional)

CheckIn
  - type (daily/weekly), date, metricEntriesJson, reflectionJson

Risk
  - title, description, likelihood (1-5), impact (1-5)
  - indicatorsJson, mitigationsJson, reviewCadence, status
  - belongs to: Segment (optional)
```

## Project Structure

```
lifeos-coach/
├── prisma/
│   ├── schema.prisma          # Database schema
│   └── seed.ts                # Default seed data
├── src/
│   ├── app/
│   │   ├── api/               # API route handlers
│   │   ├── dashboard/         # Dashboard page
│   │   ├── timeline/          # Goal timeline page
│   │   ├── segment/[id]/      # Segment detail page
│   │   ├── checkin/daily/     # Daily check-in page
│   │   ├── review/weekly/     # Weekly review page
│   │   ├── coach/             # AI coach chat page
│   │   ├── risks/             # Risk register page
│   │   ├── settings/          # Settings page
│   │   ├── onboarding/        # Onboarding wizard
│   │   ├── layout.tsx         # Root layout with nav
│   │   └── page.tsx           # Landing / redirect
│   ├── components/
│   │   └── Nav.tsx            # Sidebar navigation
│   └── lib/
│       ├── db.ts              # Prisma client singleton
│       ├── schemas.ts         # Zod validation schemas
│       └── ai/
│           ├── coach-service.ts   # Claude API integration
│           ├── prompt-builder.ts  # System prompt construction
│           └── mock-coach.ts      # Fallback when no API key
├── .env.local                 # ANTHROPIC_API_KEY (not committed)
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT
