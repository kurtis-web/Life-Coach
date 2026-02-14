import { z } from "zod";

// ── Enums ──
export const HorizonEnum = z.union([
  z.literal(1),
  z.literal(3),
  z.literal(5),
  z.literal(10),
  z.literal(20),
]);
export type Horizon = z.infer<typeof HorizonEnum>;
export const HORIZONS: Horizon[] = [20, 10, 5, 3, 1];

export const GoalTypeEnum = z.enum(["quant", "qual"]);
export const GoalStatusEnum = z.enum(["active", "paused", "done"]);
export const MilestoneStatusEnum = z.enum(["pending", "in_progress", "done"]);
export const ActionCadenceEnum = z.enum(["one-time", "daily", "weekly", "custom"]);
export const ActionStatusEnum = z.enum(["active", "completed", "skipped"]);
export const CheckInTypeEnum = z.enum(["daily", "weekly"]);
export const MetricTypeEnum = z.enum(["number", "boolean", "scale", "text"]);
export const MetricDirectionEnum = z.enum(["higherBetter", "lowerBetter", "neutral"]);
export const RiskStatusEnum = z.enum(["active", "mitigated", "watch"]);
export const ReviewCadenceEnum = z.enum(["weekly", "monthly"]);
export const LikelihoodImpactEnum = z.number().int().min(1).max(5);

// ── Create/Update Schemas ──
export const CreateGoalSchema = z.object({
  segmentId: z.string(),
  horizon: HorizonEnum,
  title: z.string().min(1),
  description: z.string().optional(),
  type: GoalTypeEnum.default("quant"),
  targetJson: z.string().optional(),
  baselineJson: z.string().optional(),
  status: GoalStatusEnum.default("active"),
});

export const UpdateGoalSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  status: GoalStatusEnum.optional(),
  targetJson: z.string().optional(),
  baselineJson: z.string().optional(),
});

export const CreateMilestoneSchema = z.object({
  goalId: z.string(),
  title: z.string().min(1),
  dueDate: z.string().optional(),
  successCriteriaJson: z.string().optional(),
  status: MilestoneStatusEnum.default("pending"),
});

export const CreateActionSchema = z.object({
  goalId: z.string().optional(),
  segmentId: z.string().optional(),
  title: z.string().min(1),
  cadence: ActionCadenceEnum.default("one-time"),
  scheduleJson: z.string().optional(),
  nextDueAt: z.string().optional(),
  status: ActionStatusEnum.default("active"),
});

export const UpdateRiskSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  likelihood: LikelihoodImpactEnum.optional(),
  impact: LikelihoodImpactEnum.optional(),
  indicatorsJson: z.string().optional(),
  mitigationsJson: z.string().optional(),
  status: RiskStatusEnum.optional(),
  reviewCadence: ReviewCadenceEnum.optional(),
});

export const CreateRiskSchema = z.object({
  segmentId: z.string().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  likelihood: LikelihoodImpactEnum.default(3),
  impact: LikelihoodImpactEnum.default(3),
  indicatorsJson: z.string().optional(),
  mitigationsJson: z.string().optional(),
  reviewCadence: ReviewCadenceEnum.default("weekly"),
  status: RiskStatusEnum.default("active"),
});

export const CheckInMetricEntry = z.object({
  metricId: z.string(),
  value: z.union([z.number(), z.boolean(), z.string()]),
});

export const DailyCheckInSchema = z.object({
  date: z.string(),
  metrics: z.array(CheckInMetricEntry),
  mood: z.number().min(1).max(10),
  win: z.string(),
  miss: z.string(),
  nextStep: z.string(),
  notes: z.string().optional(),
});

export const WeeklyReviewSchema = z.object({
  date: z.string(),
  metrics: z.array(CheckInMetricEntry),
  whatWorked: z.string(),
  whatDidnt: z.string(),
  priorities: z.array(z.string()).min(1).max(5),
  risksReviewed: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

// ── AI Coach Output Schema ──
export const CoachOutputSchema = z.object({
  proposedUpdates: z.object({
    createGoals: z.array(CreateGoalSchema).default([]),
    updateGoals: z.array(UpdateGoalSchema).default([]),
    createMilestones: z.array(CreateMilestoneSchema).default([]),
    createActions: z.array(CreateActionSchema).default([]),
    updateRisks: z.array(UpdateRiskSchema).default([]),
    createRisks: z.array(CreateRiskSchema).default([]),
    notes: z.string().optional(),
  }),
  coachMessage: z.string(),
});

export type CoachOutput = z.infer<typeof CoachOutputSchema>;
export type CreateGoal = z.infer<typeof CreateGoalSchema>;
export type UpdateGoal = z.infer<typeof UpdateGoalSchema>;
export type CreateMilestone = z.infer<typeof CreateMilestoneSchema>;
export type CreateAction = z.infer<typeof CreateActionSchema>;
export type UpdateRisk = z.infer<typeof UpdateRiskSchema>;
export type CreateRisk = z.infer<typeof CreateRiskSchema>;
export type DailyCheckIn = z.infer<typeof DailyCheckInSchema>;
export type WeeklyReview = z.infer<typeof WeeklyReviewSchema>;
