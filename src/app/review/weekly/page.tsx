"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

// ── Types ──

interface CheckIn {
  id: string;
  type: string;
  date: string;
  metricEntriesJson: string;
  reflectionJson: string;
}

interface MetricDefinition {
  id: string;
  name: string;
  type: "number" | "boolean" | "scale" | "text";
  unit: string;
  direction: string;
}

interface MetricEntry {
  metricId: string;
  value: number | boolean | string;
}

interface Action {
  id: string;
  title: string;
  cadence: string;
  nextDueAt: string | null;
  status: string;
}

interface Risk {
  id: string;
  title: string;
  description: string;
  likelihood: number;
  impact: number;
  status: string;
  indicatorsJson: string;
}

interface Reflection {
  mood?: number;
  win?: string;
  miss?: string;
  nextStep?: string;
  notes?: string;
}

interface MetricSummary {
  id: string;
  name: string;
  unit: string;
  type: string;
  direction: string;
  values: number[];
  avg: number;
  min: number;
  max: number;
  trend: "up" | "down" | "flat";
}

// ── Helpers ──

function getWeekRange(): { start: Date; end: Date; label: string } {
  const now = new Date();
  const day = now.getDay();
  // Monday-based week: getDay() returns 0 for Sunday, 1 for Monday
  const diffToMonday = day === 0 ? -6 : 1 - day;

  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return {
    start: monday,
    end: sunday,
    label: `${fmt(monday)} - ${fmt(sunday)}, ${now.getFullYear()}`,
  };
}

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

function parseJSON<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function computeTrend(values: number[]): "up" | "down" | "flat" {
  if (values.length < 2) return "flat";
  const first = values.slice(0, Math.ceil(values.length / 2));
  const second = values.slice(Math.ceil(values.length / 2));
  const avgFirst = first.reduce((a, b) => a + b, 0) / first.length;
  const avgSecond = second.reduce((a, b) => a + b, 0) / second.length;
  const diff = avgSecond - avgFirst;
  if (Math.abs(diff) < 0.5) return "flat";
  return diff > 0 ? "up" : "down";
}

function trendArrow(
  trend: "up" | "down" | "flat",
  direction: string
): { symbol: string; color: string } {
  if (trend === "flat") return { symbol: "\u2192", color: "text-[#ededed]/50" };

  if (trend === "up") {
    const isGood = direction !== "lowerBetter";
    return {
      symbol: "\u2191",
      color: isGood ? "text-green-400" : "text-red-400",
    };
  }

  // down
  const isGood = direction === "lowerBetter";
  return {
    symbol: "\u2193",
    color: isGood ? "text-green-400" : "text-red-400",
  };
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

// ── Skeleton Components ──

function SkeletonBlock({ h = "h-32" }: { h?: string }) {
  return (
    <div
      className={`bg-[#141414] border border-[#2a2a2a] rounded-xl ${h} animate-pulse`}
    />
  );
}

// ── Sparkline (div-based) ──

function Sparkline({ values, color = "bg-blue-500" }: { values: number[]; color?: string }) {
  if (values.length === 0) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  return (
    <div className="flex items-end gap-[2px] h-8">
      {values.map((v, i) => {
        const pct = ((v - min) / range) * 100;
        const height = Math.max(pct, 8);
        return (
          <div
            key={i}
            className={`${color} rounded-sm flex-1 min-w-[3px] max-w-[8px] transition-all opacity-70`}
            style={{ height: `${height}%` }}
            title={String(v)}
          />
        );
      })}
    </div>
  );
}

// ── Completion Bar ──

function CompletionBar({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-[#ededed]/60">
          {completed} of {total} actions completed
        </span>
        <span className="text-sm font-bold text-[#ededed]">{pct}%</span>
      </div>
      <div className="w-full bg-[#2a2a2a] rounded-full h-3">
        <div
          className={`h-3 rounded-full transition-all duration-500 ${
            pct >= 80
              ? "bg-green-500"
              : pct >= 50
                ? "bg-yellow-500"
                : pct > 0
                  ? "bg-orange-500"
                  : "bg-[#2a2a2a]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Main Page ──

export default function WeeklyReviewPage() {
  // Data states
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [metricDefs, setMetricDefs] = useState<MetricDefinition[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);

  // Computed
  const [metricSummaries, setMetricSummaries] = useState<MetricSummary[]>([]);
  const [collectedWins, setCollectedWins] = useState<string[]>([]);
  const [collectedMisses, setCollectedMisses] = useState<string[]>([]);

  // User inputs
  const [extraWin, setExtraWin] = useState("");
  const [extraMiss, setExtraMiss] = useState("");
  const [riskStatuses, setRiskStatuses] = useState<Record<string, string>>({});
  const [whatWorked, setWhatWorked] = useState("");
  const [whatDidnt, setWhatDidnt] = useState("");
  const [priorities, setPriorities] = useState(["", "", ""]);
  const [notes, setNotes] = useState("");

  // UI states
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const week = getWeekRange();

  // ── Data Fetching ──

  useEffect(() => {
    async function fetchAll() {
      try {
        const [checkinsRes, metricsRes, actionsRes, risksRes] =
          await Promise.all([
            fetch("/api/checkins?type=daily&limit=7"),
            fetch("/api/metrics"),
            fetch("/api/actions"),
            fetch("/api/risks"),
          ]);

        if (!checkinsRes.ok || !metricsRes.ok || !actionsRes.ok || !risksRes.ok) {
          throw new Error("Failed to load review data");
        }

        const [checkinsData, metricsData, actionsData, risksData] =
          await Promise.all([
            checkinsRes.json() as Promise<CheckIn[]>,
            metricsRes.json() as Promise<MetricDefinition[]>,
            actionsRes.json() as Promise<Action[]>,
            risksRes.json() as Promise<Risk[]>,
          ]);

        setCheckins(checkinsData);
        setMetricDefs(metricsData);
        setActions(actionsData);
        setRisks(risksData);

        // Initialize risk statuses
        const statusMap: Record<string, string> = {};
        risksData.slice(0, 5).forEach((r) => {
          statusMap[r.id] = r.status;
        });
        setRiskStatuses(statusMap);

        // ── Compute metric summaries ──
        const metricValuesMap: Record<string, number[]> = {};

        // Process check-ins in chronological order (oldest first)
        const sorted = [...checkinsData].sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        );

        for (const ci of sorted) {
          const entries: MetricEntry[] = parseJSON(ci.metricEntriesJson, []);
          for (const entry of entries) {
            if (typeof entry.value === "number") {
              if (!metricValuesMap[entry.metricId]) {
                metricValuesMap[entry.metricId] = [];
              }
              metricValuesMap[entry.metricId].push(entry.value);
            }
          }
        }

        const summaries: MetricSummary[] = metricsData
          .filter((m) => metricValuesMap[m.id] && metricValuesMap[m.id].length > 0)
          .map((m) => {
            const vals = metricValuesMap[m.id];
            const sum = vals.reduce((a, b) => a + b, 0);
            return {
              id: m.id,
              name: m.name,
              unit: m.unit,
              type: m.type,
              direction: m.direction,
              values: vals,
              avg: Math.round((sum / vals.length) * 10) / 10,
              min: Math.min(...vals),
              max: Math.max(...vals),
              trend: computeTrend(vals),
            };
          });

        setMetricSummaries(summaries);

        // ── Collect wins & misses ──
        const wins: string[] = [];
        const misses: string[] = [];

        for (const ci of sorted) {
          const reflection: Reflection = parseJSON(ci.reflectionJson, {});
          if (reflection.win) wins.push(reflection.win);
          if (reflection.miss) misses.push(reflection.miss);
        }

        setCollectedWins(wins);
        setCollectedMisses(misses);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    }
    fetchAll();
  }, []);

  // ── Computed: Actions completion ──

  const weekStart = week.start;
  const weekEnd = week.end;

  const weekActions = actions.filter((a) => {
    if (!a.nextDueAt) return false;
    const due = new Date(a.nextDueAt);
    return due >= weekStart && due <= weekEnd;
  });

  const completedActions = weekActions.filter(
    (a) => a.status === "completed"
  );

  // ── Handlers ──

  const addExtraWin = useCallback(() => {
    if (extraWin.trim()) {
      setCollectedWins((prev) => [...prev, extraWin.trim()]);
      setExtraWin("");
    }
  }, [extraWin]);

  const addExtraMiss = useCallback(() => {
    if (extraMiss.trim()) {
      setCollectedMisses((prev) => [...prev, extraMiss.trim()]);
      setExtraMiss("");
    }
  }, [extraMiss]);

  const updatePriority = useCallback(
    (index: number, value: string) => {
      setPriorities((prev) => {
        const next = [...prev];
        next[index] = value;
        return next;
      });
    },
    []
  );

  const updateRiskStatus = useCallback(
    (riskId: string, status: string) => {
      setRiskStatuses((prev) => ({ ...prev, [riskId]: status }));
    },
    []
  );

  // ── Submit ──

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    // Build metric entries from summaries (averages)
    const metricsPayload: MetricEntry[] = metricSummaries.map((s) => ({
      metricId: s.id,
      value: s.avg,
    }));

    const filteredPriorities = priorities.filter((p) => p.trim().length > 0);
    if (filteredPriorities.length === 0) {
      setError("Please enter at least one priority for next week.");
      setSubmitting(false);
      return;
    }

    // Update risk statuses
    const risksReviewed: string[] = [];
    for (const [riskId, newStatus] of Object.entries(riskStatuses)) {
      const original = risks.find((r) => r.id === riskId);
      if (original && original.status !== newStatus) {
        try {
          await fetch(`/api/risks/${riskId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: newStatus }),
          });
        } catch {
          // Non-blocking: continue even if risk update fails
        }
      }
      risksReviewed.push(riskId);
    }

    try {
      const res = await fetch("/api/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "weekly",
          date: todayISO(),
          metrics: metricsPayload,
          whatWorked: whatWorked.trim(),
          whatDidnt: whatDidnt.trim(),
          priorities: filteredPriorities,
          risksReviewed,
          notes: notes.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit weekly review");
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render: Success ──

  if (submitted) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-2xl p-8 text-center">
          <div className="text-5xl mb-4">{"\uD83C\uDF1F"}</div>
          <h1 className="text-2xl font-bold text-[#ededed] mb-2">
            Weekly Review Complete!
          </h1>
          <p className="text-[#ededed]/60 mb-4">
            Great work reflecting on your week. Now let&apos;s make next week even
            better.
          </p>

          {priorities.filter((p) => p.trim()).length > 0 && (
            <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-xl p-4 text-left max-w-sm mx-auto mb-6">
              <h3 className="text-xs uppercase tracking-wider text-[#ededed]/40 mb-3">
                Next Week&apos;s Priorities
              </h3>
              <ol className="space-y-2">
                {priorities
                  .filter((p) => p.trim())
                  .map((p, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm text-[#ededed]/80"
                    >
                      <span className="text-blue-400 font-bold mt-0.5">
                        {i + 1}.
                      </span>
                      {p}
                    </li>
                  ))}
              </ol>
            </div>
          )}

          <Link
            href="/dashboard"
            className="inline-block px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  // ── Render: Loading ──

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <div className="h-8 w-48 rounded bg-[#2a2a2a] animate-pulse mb-2" />
          <div className="h-4 w-64 rounded bg-[#2a2a2a] animate-pulse" />
        </div>
        <div className="space-y-6">
          <SkeletonBlock h="h-48" />
          <SkeletonBlock h="h-24" />
          <SkeletonBlock h="h-40" />
          <SkeletonBlock h="h-48" />
        </div>
      </div>
    );
  }

  // ── Render: Error ──

  if (error && !checkins.length && !loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Weekly Review</h1>
        <p className="text-[#ededed]/50 text-sm mb-6">{week.label}</p>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load review data</p>
          <p className="text-sm text-red-400/70">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-sm transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // ── Render: Main ──

  const topRisks = risks.slice(0, 5);

  return (
    <div className="max-w-3xl mx-auto pb-12">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[#ededed]">Weekly Review</h1>
        <p className="text-[#ededed]/50 text-sm mt-1">{week.label}</p>
        {checkins.length === 0 && (
          <p className="text-yellow-500/80 text-xs mt-2">
            No daily check-ins found this week. Some sections may be empty.
          </p>
        )}
      </div>

      <div className="space-y-8">
        {/* ── Section 1: Week in Numbers ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Week in Numbers
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-4">
            Metric trends from your {checkins.length} daily check-in
            {checkins.length !== 1 ? "s" : ""} this week.
          </p>

          {metricSummaries.length === 0 ? (
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-8 text-center">
              <p className="text-[#ededed]/40">No metric data this week.</p>
              <p className="text-xs text-[#ededed]/25 mt-1">
                Complete daily check-ins to see trends here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {metricSummaries.map((s) => {
                const arrow = trendArrow(s.trend, s.direction);
                return (
                  <div
                    key={s.id}
                    className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium text-[#ededed]">
                        {s.name}
                      </span>
                      <span className={`text-lg font-bold ${arrow.color}`}>
                        {arrow.symbol}
                      </span>
                    </div>

                    <Sparkline values={s.values} />

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#2a2a2a]">
                      <div className="text-center">
                        <p className="text-xs text-[#ededed]/40">Avg</p>
                        <p className="text-sm font-bold text-[#ededed]">
                          {s.avg}
                          {s.unit && (
                            <span className="text-[#ededed]/40 text-xs ml-0.5">
                              {s.unit}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-[#ededed]/40">Min</p>
                        <p className="text-sm font-bold text-[#ededed]">
                          {s.min}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-[#ededed]/40">Max</p>
                        <p className="text-sm font-bold text-[#ededed]">
                          {s.max}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-[#ededed]/40">Points</p>
                        <p className="text-sm font-bold text-[#ededed]">
                          {s.values.length}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Section 2: Completion Rate ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Completion Rate
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-4">
            Actions due this week and their completion status.
          </p>

          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5">
            {weekActions.length === 0 ? (
              <p className="text-[#ededed]/40 text-sm text-center py-4">
                No actions were due this week.
              </p>
            ) : (
              <>
                <CompletionBar
                  completed={completedActions.length}
                  total={weekActions.length}
                />

                <div className="mt-4 space-y-2">
                  {weekActions.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0 ${
                          a.status === "completed"
                            ? "bg-green-500/20 text-green-400"
                            : a.status === "skipped"
                              ? "bg-yellow-500/20 text-yellow-400"
                              : "bg-[#2a2a2a] text-[#ededed]/40"
                        }`}
                      >
                        {a.status === "completed"
                          ? "\u2713"
                          : a.status === "skipped"
                            ? "\u2013"
                            : "\u25CB"}
                      </span>
                      <span
                        className={
                          a.status === "completed"
                            ? "text-[#ededed]/50 line-through"
                            : "text-[#ededed]/80"
                        }
                      >
                        {a.title}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        {/* ── Section 3: Wins & Misses ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Wins &amp; Misses
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-4">
            Collected from your daily check-ins. Add more below.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Wins */}
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
              <h3 className="text-sm font-medium text-green-400 mb-3">
                {"\u2728"} Wins
              </h3>
              {collectedWins.length === 0 ? (
                <p className="text-xs text-[#ededed]/30 mb-3">
                  No wins recorded this week.
                </p>
              ) : (
                <ul className="space-y-2 mb-3">
                  {collectedWins.map((w, i) => (
                    <li
                      key={i}
                      className="text-sm text-[#ededed]/70 flex items-start gap-2"
                    >
                      <span className="text-green-400/60 mt-0.5 shrink-0">
                        {"\u2022"}
                      </span>
                      {w}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={extraWin}
                  onChange={(e) => setExtraWin(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addExtraWin()}
                  placeholder="Add a win..."
                  className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-green-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={addExtraWin}
                  className="px-3 py-2 bg-green-500/20 text-green-400 rounded-lg text-sm hover:bg-green-500/30 transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            {/* Misses */}
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
              <h3 className="text-sm font-medium text-orange-400 mb-3">
                {"\uD83D\uDCA1"} Misses
              </h3>
              {collectedMisses.length === 0 ? (
                <p className="text-xs text-[#ededed]/30 mb-3">
                  No misses recorded this week.
                </p>
              ) : (
                <ul className="space-y-2 mb-3">
                  {collectedMisses.map((m, i) => (
                    <li
                      key={i}
                      className="text-sm text-[#ededed]/70 flex items-start gap-2"
                    >
                      <span className="text-orange-400/60 mt-0.5 shrink-0">
                        {"\u2022"}
                      </span>
                      {m}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={extraMiss}
                  onChange={(e) => setExtraMiss(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addExtraMiss()}
                  placeholder="Add a miss..."
                  className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-orange-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={addExtraMiss}
                  className="px-3 py-2 bg-orange-500/20 text-orange-400 rounded-lg text-sm hover:bg-orange-500/30 transition-colors"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ── Section 4: Risk Review ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Risk Review
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-4">
            Top 5 risks by exposure. Update statuses as needed.
          </p>

          {topRisks.length === 0 ? (
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-8 text-center">
              <p className="text-[#ededed]/40">No risks tracked yet.</p>
              <p className="text-xs text-[#ededed]/25 mt-1">
                Add risks from the Risks page to review them here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {topRisks.map((risk) => {
                const exposure = risk.likelihood * risk.impact;
                const label = riskExposureLabel(exposure);
                const indicators: string[] = parseJSON(
                  risk.indicatorsJson,
                  []
                );
                const currentStatus = riskStatuses[risk.id] || risk.status;

                return (
                  <div
                    key={risk.id}
                    className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-sm font-medium text-[#ededed] truncate">
                            {risk.title}
                          </h4>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${label.className}`}
                          >
                            {exposure} - {label.text}
                          </span>
                        </div>
                        {indicators.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {indicators.map((ind, i) => (
                              <span
                                key={i}
                                className="text-[10px] bg-[#2a2a2a] text-[#ededed]/50 px-2 py-0.5 rounded"
                              >
                                {ind}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <select
                        value={currentStatus}
                        onChange={(e) =>
                          updateRiskStatus(risk.id, e.target.value)
                        }
                        className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-2 py-1.5 text-xs text-[#ededed] focus:outline-none focus:border-blue-500 shrink-0"
                      >
                        <option value="active">Active</option>
                        <option value="mitigated">Mitigated</option>
                        <option value="watch">Watch</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-[#ededed]/40">
                      <span>
                        L:{" "}
                        <span className="text-[#ededed]/60">
                          {risk.likelihood}
                        </span>
                      </span>
                      <span>
                        I:{" "}
                        <span className="text-[#ededed]/60">{risk.impact}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Section 5: What Worked ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            What worked this week?
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-3">
            Strategies, habits, or approaches that paid off.
          </p>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <textarea
              value={whatWorked}
              onChange={(e) => setWhatWorked(e.target.value)}
              rows={4}
              placeholder="What systems, routines, or decisions worked well?"
              className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors resize-none"
            />
          </div>
        </section>

        {/* ── Section 6: What Didn't Work ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            What didn&apos;t work?
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-3">
            What got in the way? What would you change?
          </p>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <textarea
              value={whatDidnt}
              onChange={(e) => setWhatDidnt(e.target.value)}
              rows={4}
              placeholder="What obstacles, bad habits, or missed opportunities came up?"
              className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors resize-none"
            />
          </div>
        </section>

        {/* ── Section 7: Next Week's Priorities ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Next Week&apos;s Top 3 Priorities
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-3">
            What are the most important things to focus on?
          </p>
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4 flex items-center gap-3"
              >
                <span className="text-blue-400 font-bold text-lg w-6 text-center shrink-0">
                  {i + 1}
                </span>
                <input
                  type="text"
                  value={priorities[i]}
                  onChange={(e) => updatePriority(i, e.target.value)}
                  placeholder={
                    i === 0
                      ? "Most important priority..."
                      : i === 1
                        ? "Second priority..."
                        : "Third priority..."
                  }
                  className="flex-1 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            ))}
          </div>
        </section>

        {/* ── Section 8: Additional Notes ── */}
        <section>
          <h2 className="text-lg font-semibold text-[#ededed] mb-1">
            Additional Notes
          </h2>
          <p className="text-sm text-[#ededed]/40 mb-3">
            Anything else you want to capture. Optional.
          </p>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Free-form notes, ideas, context for next week..."
              className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors resize-none"
            />
          </div>
        </section>

        {/* ── Submit ── */}
        <div className="pt-4 border-t border-[#2a2a2a]">
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm mb-4">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-4 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500/50 disabled:cursor-not-allowed text-white rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting Review...
              </>
            ) : (
              "Submit Weekly Review"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
