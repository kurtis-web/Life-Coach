"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// ── Types ──

interface Segment {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
}

interface Milestone {
  id: string;
  goalId: string;
  title: string;
  status: string;
}

interface Action {
  id: string;
  goalId: string | null;
  segmentId: string | null;
  title: string;
  cadence: string;
  nextDueAt: string | null;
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
  milestones: Milestone[];
  actions: Action[];
}

interface Risk {
  id: string;
  segmentId: string | null;
  title: string;
  likelihood: number;
  impact: number;
  status: string;
}

interface CheckIn {
  id: string;
  type: string;
  date: string;
  reflectionJson: string;
}

// ── Helpers ──

function getGoalProgress(goal: Goal): number {
  if (goal.milestones.length === 0) return 0;
  const done = goal.milestones.filter((m) => m.status === "done").length;
  return Math.round((done / goal.milestones.length) * 100);
}

function isToday(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function isDueOrOverdue(dateStr: string | null): boolean {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  return d <= now;
}

function computeStreak(checkins: CheckIn[]): number {
  if (checkins.length === 0) return 0;

  const sorted = [...checkins].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < sorted.length; i++) {
    const checkDate = new Date(sorted[i].date);
    checkDate.setHours(0, 0, 0, 0);

    const expected = new Date(today);
    expected.setDate(expected.getDate() - i);

    if (checkDate.getTime() === expected.getTime()) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

function riskExposureLabel(exposure: number): {
  text: string;
  className: string;
} {
  if (exposure >= 15)
    return { text: "Critical", className: "bg-red-500/20 text-red-400" };
  if (exposure >= 8)
    return { text: "High", className: "bg-orange-500/20 text-orange-400" };
  if (exposure >= 4)
    return { text: "Medium", className: "bg-yellow-500/20 text-yellow-400" };
  return { text: "Low", className: "bg-green-500/20 text-green-400" };
}

// ── Skeleton Component ──

function SkeletonCard() {
  return (
    <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5 animate-pulse">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-[#2a2a2a]" />
        <div className="h-5 w-28 rounded bg-[#2a2a2a]" />
      </div>
      <div className="space-y-3">
        <div className="h-4 w-full rounded bg-[#2a2a2a]" />
        <div className="h-4 w-3/4 rounded bg-[#2a2a2a]" />
        <div className="h-4 w-1/2 rounded bg-[#2a2a2a]" />
      </div>
    </div>
  );
}

function SkeletonStat() {
  return (
    <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4 animate-pulse">
      <div className="h-3 w-20 rounded bg-[#2a2a2a] mb-2" />
      <div className="h-7 w-12 rounded bg-[#2a2a2a]" />
    </div>
  );
}

// ── Quick Add Menu ──

function QuickAddMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const options = [
    { label: "New Goal", href: "/timeline", icon: "🎯" },
    { label: "New Action", href: "/dashboard", icon: "⚡" },
    { label: "Log Metric", href: "/checkin/daily", icon: "📊" },
  ];

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="fixed bottom-24 right-8 z-50 bg-[#141414] border border-[#2a2a2a] rounded-xl shadow-2xl shadow-black/50 p-2 min-w-[180px]">
        {options.map((opt) => (
          <Link
            key={opt.label}
            href={opt.href}
            onClick={onClose}
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm text-[#ededed]/80 hover:bg-white/5 hover:text-[#ededed] transition-colors"
          >
            <span className="text-lg">{opt.icon}</span>
            <span>{opt.label}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

// ── Main Dashboard ──

export default function DashboardPage() {
  const [segments, setSegments] = useState<Segment[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  useEffect(() => {
    async function fetchAll() {
      try {
        const [segRes, goalRes, riskRes, actionRes, checkinRes] =
          await Promise.all([
            fetch("/api/segments"),
            fetch("/api/goals"),
            fetch("/api/risks"),
            fetch("/api/actions"),
            fetch("/api/checkins?type=daily&limit=30"),
          ]);

        if (
          !segRes.ok ||
          !goalRes.ok ||
          !riskRes.ok ||
          !actionRes.ok ||
          !checkinRes.ok
        ) {
          throw new Error("Failed to load dashboard data");
        }

        const [segData, goalData, riskData, actionData, checkinData] =
          await Promise.all([
            segRes.json(),
            goalRes.json(),
            riskRes.json(),
            actionRes.json(),
            checkinRes.json(),
          ]);

        setSegments(segData);
        setGoals(goalData);
        setRisks(riskData);
        setActions(actionData);
        setCheckins(checkinData);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setLoading(false);
      }
    }

    fetchAll();
  }, []);

  // ── Computed values ──

  const activeGoals = goals.filter((g) => g.status === "active");
  const actionsDueToday = actions.filter(
    (a) => a.status === "active" && isDueOrOverdue(a.nextDueAt)
  );
  const streak = computeStreak(checkins);

  const topRiskExposure = risks.reduce((max, r) => {
    const exposure = r.likelihood * r.impact;
    return exposure > max ? exposure : max;
  }, 0);

  // ── Segment card data ──

  function getSegmentData(segment: Segment) {
    const segGoals = goals.filter((g) => g.segmentId === segment.id);
    const segActiveGoals = segGoals.filter((g) => g.status === "active");
    const segRisks = risks.filter((r) => r.segmentId === segment.id);
    const segActions = actions.filter((a) => a.segmentId === segment.id);

    const riskExposure = segRisks.reduce(
      (sum, r) => sum + r.likelihood * r.impact,
      0
    );

    const topGoals = segActiveGoals.slice(0, 3);

    const nextDueAction = segActions
      .filter((a) => a.status === "active" && a.nextDueAt)
      .sort(
        (a, b) =>
          new Date(a.nextDueAt!).getTime() - new Date(b.nextDueAt!).getTime()
      )[0];

    return {
      goalCount: segGoals.length,
      activeGoalCount: segActiveGoals.length,
      topGoals,
      riskExposure,
      nextDueAction,
    };
  }

  // ── Render ──

  if (error) {
    return (
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load dashboard</p>
          <p className="text-sm text-red-400/70">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Dashboard</h1>

      {/* Quick Stats Row */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonStat key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Active Goals
            </p>
            <p className="text-2xl font-bold text-blue-400">
              {activeGoals.length}
            </p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Due Today
            </p>
            <p className="text-2xl font-bold text-orange-400">
              {actionsDueToday.length}
            </p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Daily Streak
            </p>
            <p className="text-2xl font-bold text-green-400">
              {streak}
              <span className="text-sm font-normal text-[#ededed]/50 ml-1">
                days
              </span>
            </p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Top Risk Exposure
            </p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold text-[#ededed]">
                {topRiskExposure}
              </p>
              {topRiskExposure > 0 && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium ${riskExposureLabel(topRiskExposure).className}`}
                >
                  {riskExposureLabel(topRiskExposure).text}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Segment Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : segments.length === 0 ? (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-12 text-center">
          <p className="text-[#ededed]/50 text-lg">No segments found.</p>
          <p className="text-[#ededed]/30 text-sm mt-1">
            Create your first life segment to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {segments.map((segment) => {
            const data = getSegmentData(segment);
            return (
              <Link
                key={segment.id}
                href={`/segment/${segment.id}`}
                className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5 hover:border-[#3a3a3a] hover:bg-[#181818] transition-all group"
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{segment.icon}</span>
                    <h3 className="font-semibold text-[#ededed] group-hover:text-blue-400 transition-colors">
                      {segment.name}
                    </h3>
                  </div>
                  <span className="text-xs text-[#ededed]/40 bg-[#2a2a2a] px-2 py-1 rounded-full">
                    {data.goalCount} goal{data.goalCount !== 1 ? "s" : ""}
                  </span>
                </div>

                {/* Active Goals */}
                {data.topGoals.length > 0 ? (
                  <div className="space-y-2.5 mb-4">
                    {data.topGoals.map((goal) => {
                      const progress = getGoalProgress(goal);
                      return (
                        <div key={goal.id}>
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm text-[#ededed]/80 truncate max-w-[70%]">
                              {goal.title}
                            </p>
                            <span className="text-xs text-[#ededed]/40">
                              {progress}%
                            </span>
                          </div>
                          <div className="w-full bg-[#2a2a2a] rounded-full h-1.5">
                            <div
                              className="bg-blue-500 h-1.5 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-[#ededed]/30 mb-4">
                    No active goals
                  </p>
                )}

                {/* Footer: Next action + risk exposure */}
                <div className="flex items-center justify-between pt-3 border-t border-[#2a2a2a]">
                  {data.nextDueAction ? (
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
                      <span className="text-xs text-blue-400 shrink-0">
                        Next:
                      </span>
                      <span className="text-xs text-[#ededed]/60 truncate">
                        {data.nextDueAction.title}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-[#ededed]/30">
                      No actions due
                    </span>
                  )}
                  {data.riskExposure > 0 && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${riskExposureLabel(data.riskExposure).className}`}
                    >
                      {data.riskExposure}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Quick Add Floating Button */}
      <button
        onClick={() => setQuickAddOpen((prev) => !prev)}
        className="fixed bottom-8 right-8 w-14 h-14 bg-blue-500 hover:bg-blue-600 text-white rounded-full shadow-lg shadow-blue-500/25 flex items-center justify-center text-2xl transition-all hover:scale-105 z-50"
        aria-label="Quick add"
      >
        <span
          className={`transition-transform ${quickAddOpen ? "rotate-45" : ""}`}
        >
          +
        </span>
      </button>
      <QuickAddMenu
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
      />
    </div>
  );
}
