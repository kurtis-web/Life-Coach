"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// ── Types ──

interface Milestone {
  id: string;
  goalId: string;
  title: string;
  status: string;
}

interface Action {
  id: string;
  title: string;
  status: string;
}

interface Goal {
  id: string;
  segmentId: string;
  horizon: number;
  title: string;
  description: string;
  type: string;
  status: string;
  targetJson: string;
  milestones: Milestone[];
  actions: Action[];
}

interface Segment {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
}

// ── Constants ──

const HORIZON_CONFIG: {
  value: number;
  label: string;
  subtitle: string;
}[] = [
  { value: 20, label: "20-Year Vision", subtitle: "Where do you see yourself?" },
  { value: 10, label: "10-Year Targets", subtitle: "Major life milestones" },
  { value: 5, label: "5-Year Plan", subtitle: "Strategic objectives" },
  { value: 3, label: "3-Year Goals", subtitle: "Tangible achievements" },
  { value: 1, label: "1-Year Objectives", subtitle: "Immediate priorities" },
];

// ── Status Pill ──

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-500/20 text-green-400",
    paused: "bg-yellow-500/20 text-yellow-400",
    done: "bg-blue-500/20 text-blue-400",
  };

  return (
    <span
      className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] ?? "bg-[#2a2a2a] text-[#ededed]/50"}`}
    >
      {status}
    </span>
  );
}

// ── Goal Detail Modal ──

function GoalModal({
  goal,
  segment,
  onClose,
}: {
  goal: Goal;
  segment: Segment | undefined;
  onClose: () => void;
}) {
  let targetInfo: string | null = null;
  try {
    const parsed = JSON.parse(goal.targetJson);
    if (parsed.targetValue) {
      targetInfo = `Target: ${parsed.targetValue}${parsed.targetDate ? ` by ${parsed.targetDate}` : ""}`;
    } else if (parsed.successCriteria) {
      targetInfo = parsed.successCriteria;
    }
  } catch {
    // ignore
  }

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto shadow-2xl shadow-black/50">
          {/* Header */}
          <div className="p-6 border-b border-[#2a2a2a]">
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  {segment && (
                    <span className="text-xs bg-[#2a2a2a] text-[#ededed]/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <span>{segment.icon}</span>
                      {segment.name}
                    </span>
                  )}
                  <StatusPill status={goal.status} />
                </div>
                <h2 className="text-xl font-bold text-[#ededed]">
                  {goal.title}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="text-[#ededed]/40 hover:text-[#ededed] text-xl ml-4 shrink-0"
              >
                x
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            {goal.description && (
              <p className="text-sm text-[#ededed]/70">{goal.description}</p>
            )}

            {targetInfo && (
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                <p className="text-xs text-blue-400 font-medium uppercase tracking-wider mb-1">
                  Target
                </p>
                <p className="text-sm text-[#ededed]/80">{targetInfo}</p>
              </div>
            )}

            <div className="flex items-center gap-4 text-sm text-[#ededed]/50">
              <span>
                Horizon: {goal.horizon}Y
              </span>
              <span>
                Type: {goal.type === "quant" ? "Quantitative" : "Qualitative"}
              </span>
            </div>

            {/* Milestones */}
            {goal.milestones.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-[#ededed]/70 mb-2">
                  Milestones ({goal.milestones.filter((m) => m.status === "done").length}/{goal.milestones.length})
                </h3>
                <div className="space-y-1.5">
                  {goal.milestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center text-xs shrink-0 ${
                          m.status === "done"
                            ? "bg-blue-500 border-blue-500 text-white"
                            : m.status === "in_progress"
                              ? "border-blue-500 text-blue-500"
                              : "border-[#2a2a2a]"
                        }`}
                      >
                        {m.status === "done" ? "\u2713" : ""}
                      </span>
                      <span
                        className={
                          m.status === "done"
                            ? "text-[#ededed]/40 line-through"
                            : "text-[#ededed]/80"
                        }
                      >
                        {m.title}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Link to segment */}
            {segment && (
              <Link
                href={`/segment/${segment.id}`}
                onClick={onClose}
                className="inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300 transition-colors"
              >
                View in {segment.name}
                <span>&rarr;</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Skeleton ──

function SkeletonTimeline() {
  return (
    <div className="space-y-12">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="relative pl-10">
          <div className="absolute left-0 top-1 w-5 h-5 rounded-full bg-[#2a2a2a] animate-pulse" />
          {i < 4 && (
            <div className="absolute left-[9px] top-6 w-0.5 h-full bg-[#2a2a2a] animate-pulse" />
          )}
          <div className="animate-pulse">
            <div className="h-6 w-40 bg-[#2a2a2a] rounded mb-2" />
            <div className="h-4 w-56 bg-[#2a2a2a] rounded mb-4" />
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4 space-y-3">
              <div className="h-4 w-3/4 bg-[#2a2a2a] rounded" />
              <div className="h-4 w-1/2 bg-[#2a2a2a] rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Main Timeline ──

export default function TimelinePage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [goalRes, segRes] = await Promise.all([
          fetch("/api/goals"),
          fetch("/api/segments"),
        ]);

        if (!goalRes.ok || !segRes.ok) {
          throw new Error("Failed to load timeline data");
        }

        const [goalData, segData] = await Promise.all([
          goalRes.json(),
          segRes.json(),
        ]);

        setGoals(goalData);
        setSegments(segData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const segmentMap = new Map(segments.map((s) => [s.id, s]));

  function getGoalsForHorizon(horizon: number): Map<string, Goal[]> {
    const horizonGoals = goals.filter((g) => g.horizon === horizon);
    const grouped = new Map<string, Goal[]>();

    for (const goal of horizonGoals) {
      const segId = goal.segmentId;
      if (!grouped.has(segId)) {
        grouped.set(segId, []);
      }
      grouped.get(segId)!.push(goal);
    }

    return grouped;
  }

  // ── Render ──

  if (error) {
    return (
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Timeline</h1>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load timeline</p>
          <p className="text-sm text-red-400/70">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Timeline</h1>
        <p className="text-[#ededed]/50 mt-1">
          Future-back planning: start with your 20-year vision and work backward
          to this year.
        </p>
      </div>

      {loading ? (
        <SkeletonTimeline />
      ) : (
        <div className="relative">
          {HORIZON_CONFIG.map((horizon, index) => {
            const groupedGoals = getGoalsForHorizon(horizon.value);
            const isLast = index === HORIZON_CONFIG.length - 1;
            const hasGoals = groupedGoals.size > 0;

            return (
              <div key={horizon.value} className="relative pl-10 pb-12">
                {/* Timeline connector */}
                <div
                  className={`absolute left-0 top-1.5 w-5 h-5 rounded-full border-2 z-10 ${
                    hasGoals
                      ? "bg-blue-500 border-blue-500"
                      : "bg-[#0a0a0a] border-[#2a2a2a]"
                  }`}
                />
                {!isLast && (
                  <div className="absolute left-[9px] top-7 w-0.5 h-[calc(100%-12px)] bg-[#2a2a2a]" />
                )}

                {/* Horizon Header */}
                <div className="mb-4">
                  <h2 className="text-xl font-bold text-[#ededed]">
                    {horizon.label}
                  </h2>
                  <p className="text-sm text-[#ededed]/40">{horizon.subtitle}</p>
                </div>

                {/* Goals by Segment */}
                {hasGoals ? (
                  <div className="space-y-4">
                    {Array.from(groupedGoals.entries()).map(
                      ([segId, segGoals]) => {
                        const segment = segmentMap.get(segId);
                        return (
                          <div
                            key={segId}
                            className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden"
                          >
                            {/* Segment header */}
                            <div className="px-4 py-2.5 bg-[#1a1a1a] border-b border-[#2a2a2a] flex items-center gap-2">
                              <span className="text-sm">
                                {segment?.icon ?? ""}
                              </span>
                              <span className="text-sm font-medium text-[#ededed]/70">
                                {segment?.name ?? "Unknown"}
                              </span>
                            </div>

                            {/* Goal list */}
                            <div className="divide-y divide-[#2a2a2a]">
                              {segGoals.map((goal) => {
                                const milestoneCount = goal.milestones.length;
                                const doneMilestones = goal.milestones.filter(
                                  (m) => m.status === "done"
                                ).length;

                                let targetInfo: string | null = null;
                                try {
                                  const parsed = JSON.parse(goal.targetJson);
                                  if (parsed.targetValue) {
                                    targetInfo = `Target: ${parsed.targetValue}`;
                                  }
                                } catch {
                                  // ignore
                                }

                                return (
                                  <button
                                    key={goal.id}
                                    onClick={() => setSelectedGoal(goal)}
                                    className="w-full px-4 py-3 text-left hover:bg-white/[0.02] transition-colors"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                          <h4 className="text-sm font-medium text-[#ededed] truncate">
                                            {goal.title}
                                          </h4>
                                          <StatusPill status={goal.status} />
                                        </div>
                                        <div className="flex items-center gap-3 text-xs text-[#ededed]/40">
                                          {milestoneCount > 0 && (
                                            <span>
                                              {doneMilestones}/{milestoneCount}{" "}
                                              milestones
                                            </span>
                                          )}
                                          {targetInfo && (
                                            <span>{targetInfo}</span>
                                          )}
                                          <span className="capitalize">
                                            {goal.type === "quant"
                                              ? "Quantitative"
                                              : "Qualitative"}
                                          </span>
                                        </div>
                                      </div>
                                      <span className="text-[#ededed]/20 text-sm shrink-0 mt-0.5">
                                        &rsaquo;
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                ) : (
                  <div className="bg-[#141414] border border-dashed border-[#2a2a2a] rounded-xl p-6 text-center">
                    <p className="text-sm text-[#ededed]/40">
                      No goals set for this horizon.
                      {horizon.value === 20
                        ? " Start with your 20-year vision and work backward."
                        : ` Define your ${horizon.label.toLowerCase()} to bridge from your longer-term vision.`}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Detail Modal */}
      {selectedGoal && (
        <GoalModal
          goal={selectedGoal}
          segment={segmentMap.get(selectedGoal.segmentId)}
          onClose={() => setSelectedGoal(null)}
        />
      )}
    </div>
  );
}
