"use client";

import React, { useEffect, useState, useCallback } from "react";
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
  dueDate: string | null;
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
  description: string;
  likelihood: number;
  impact: number;
  status: string;
  indicatorsJson: string;
  mitigationsJson: string;
}

// ── Constants ──

const HORIZONS = [
  { value: 20, label: "20-Year Vision" },
  { value: 10, label: "10-Year Targets" },
  { value: 5, label: "5-Year Plan" },
  { value: 3, label: "3-Year Goals" },
  { value: 1, label: "1-Year Objectives" },
];

// ── Status Badge ──

function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-green-500/20 text-green-400",
    paused: "bg-yellow-500/20 text-yellow-400",
    done: "bg-blue-500/20 text-blue-400",
    pending: "bg-[#2a2a2a] text-[#ededed]/50",
    in_progress: "bg-blue-500/20 text-blue-400",
    mitigated: "bg-green-500/20 text-green-400",
    watch: "bg-orange-500/20 text-orange-400",
    completed: "bg-blue-500/20 text-blue-400",
    skipped: "bg-[#2a2a2a] text-[#ededed]/40",
  };

  return (
    <span
      className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] ?? "bg-[#2a2a2a] text-[#ededed]/50"}`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

// ── Risk Exposure Badge ──

function RiskExposureBadge({ exposure }: { exposure: number }) {
  let className = "bg-green-500/20 text-green-400";
  let text = "Low";

  if (exposure >= 15) {
    className = "bg-red-500/20 text-red-400";
    text = "Critical";
  } else if (exposure >= 8) {
    className = "bg-orange-500/20 text-orange-400";
    text = "High";
  } else if (exposure >= 4) {
    className = "bg-yellow-500/20 text-yellow-400";
    text = "Medium";
  }

  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${className}`}>
      {text} ({exposure})
    </span>
  );
}

// ── Add Goal Form ──

function AddGoalForm({
  segmentId,
  onCreated,
}: {
  segmentId: string;
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [horizon, setHorizon] = useState(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("quant");
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segmentId,
          horizon,
          title: title.trim(),
          description: description.trim(),
          type,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to create goal");
      }

      setTitle("");
      setDescription("");
      setHorizon(1);
      setType("quant");
      setOpen(false);
      onCreated();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-sm text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1.5"
      >
        <span className="text-lg leading-none">+</span> Add Goal
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4 space-y-3"
    >
      <div className="flex items-center gap-3">
        <select
          value={horizon}
          onChange={(e) => setHorizon(Number(e.target.value))}
          className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500"
        >
          {HORIZONS.map((h) => (
            <option key={h.value} value={h.value}>
              {h.label}
            </option>
          ))}
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500"
        >
          <option value="quant">Quantitative</option>
          <option value="qual">Qualitative</option>
        </select>
      </div>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Goal title..."
        className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500"
        required
      />
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Description (optional)..."
        rows={2}
        className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500 resize-none"
      />
      {formError && (
        <p className="text-xs text-red-400">{formError}</p>
      )}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting || !title.trim()}
          className="px-4 py-2 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          {submitting ? "Creating..." : "Create Goal"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setFormError(null);
          }}
          className="px-4 py-2 text-sm text-[#ededed]/50 hover:text-[#ededed]/80 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Add Milestone Form ──

function AddMilestoneForm({
  goalId,
  onCreated,
}: {
  goalId: string;
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch("/api/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goalId,
          title: title.trim(),
          dueDate: dueDate || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to create milestone");
      }

      setTitle("");
      setDueDate("");
      setOpen(false);
      onCreated();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
      >
        <span className="leading-none">+</span> Add Milestone
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-2 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-3 space-y-2"
    >
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Milestone title..."
        className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500"
        required
      />
      <input
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        className="bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-sm text-[#ededed] focus:outline-none focus:border-blue-500"
      />
      {formError && (
        <p className="text-xs text-red-400">{formError}</p>
      )}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting || !title.trim()}
          className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg transition-colors"
        >
          {submitting ? "Adding..." : "Add"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setFormError(null);
          }}
          className="text-xs text-[#ededed]/50 hover:text-[#ededed]/80 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Milestone Toggle ──

function MilestoneCheckbox({
  milestone,
  onToggle,
}: {
  milestone: Milestone;
  onToggle: (id: string, newStatus: string) => void;
}) {
  const isDone = milestone.status === "done";

  return (
    <button
      onClick={() => onToggle(milestone.id, isDone ? "pending" : "done")}
      className="flex items-start gap-2 w-full text-left group"
    >
      <span
        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center text-xs shrink-0 transition-colors ${
          isDone
            ? "bg-blue-500 border-blue-500 text-white"
            : milestone.status === "in_progress"
              ? "border-blue-500 text-blue-500"
              : "border-[#2a2a2a] group-hover:border-[#4a4a4a]"
        }`}
      >
        {isDone ? "\u2713" : ""}
      </span>
      <div className="flex-1 min-w-0">
        <span
          className={`text-sm ${
            isDone
              ? "text-[#ededed]/40 line-through"
              : "text-[#ededed]/80"
          }`}
        >
          {milestone.title}
        </span>
        {milestone.dueDate && (
          <span className="text-xs text-[#ededed]/30 ml-2">
            Due {new Date(milestone.dueDate).toLocaleDateString()}
          </span>
        )}
      </div>
    </button>
  );
}

// ── Skeleton ──

function SkeletonPage() {
  return (
    <div className="max-w-5xl mx-auto animate-pulse">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 rounded-xl bg-[#2a2a2a]" />
        <div>
          <div className="h-7 w-48 rounded bg-[#2a2a2a] mb-2" />
          <div className="h-4 w-32 rounded bg-[#2a2a2a]" />
        </div>
      </div>

      <div className="h-5 w-64 rounded bg-[#2a2a2a] mb-4" />
      <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5 space-y-4">
        <div className="h-4 w-3/4 rounded bg-[#2a2a2a]" />
        <div className="h-4 w-1/2 rounded bg-[#2a2a2a]" />
        <div className="h-4 w-2/3 rounded bg-[#2a2a2a]" />
      </div>
    </div>
  );
}

// ── Main Page ──

export default function SegmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: segmentId } = React.use(params);

  const [segment, setSegment] = useState<Segment | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeHorizon, setActiveHorizon] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [segRes, goalRes, riskRes, actionRes] = await Promise.all([
        fetch("/api/segments"),
        fetch(`/api/goals?segmentId=${segmentId}`),
        fetch("/api/risks"),
        fetch("/api/actions"),
      ]);

      if (!segRes.ok || !goalRes.ok || !riskRes.ok || !actionRes.ok) {
        throw new Error("Failed to load segment data");
      }

      const [segData, goalData, riskData, actionData] = await Promise.all([
        segRes.json(),
        goalRes.json(),
        riskRes.json(),
        actionRes.json(),
      ]);

      const foundSegment = segData.find(
        (s: Segment) => s.id === segmentId
      );
      if (!foundSegment) {
        throw new Error("Segment not found");
      }

      setSegment(foundSegment);
      setGoals(goalData);
      setRisks(
        riskData.filter((r: Risk) => r.segmentId === segmentId)
      );
      setActions(
        actionData.filter((a: Action) => a.segmentId === segmentId)
      );

      // Set default active horizon to the first that has goals, or 1
      if (goalData.length > 0) {
        const horizonWithGoals = HORIZONS.find((h) =>
          goalData.some((g: Goal) => g.horizon === h.value)
        );
        setActiveHorizon(horizonWithGoals?.value ?? 1);
      } else {
        setActiveHorizon(1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [segmentId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Milestone toggle handler ──

  async function handleMilestoneToggle(milestoneId: string, newStatus: string) {
    try {
      const res = await fetch(`/api/milestones/${milestoneId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        // Re-fetch goals to get updated data
        const goalRes = await fetch(`/api/goals?segmentId=${segmentId}`);
        if (goalRes.ok) {
          const goalData = await goalRes.json();
          setGoals(goalData);
        }
      }
    } catch {
      // Silently fail; user can retry
    }
  }

  // ── Computed ──

  const totalRiskExposure = risks.reduce(
    (sum, r) => sum + r.likelihood * r.impact,
    0
  );

  const goalsByHorizon = new Map<number, Goal[]>();
  for (const h of HORIZONS) {
    goalsByHorizon.set(
      h.value,
      goals.filter((g) => g.horizon === h.value)
    );
  }

  // ── Render ──

  if (loading) return <SkeletonPage />;

  if (error) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load segment</p>
          <p className="text-sm text-red-400/70">{error}</p>
          <Link
            href="/dashboard"
            className="inline-block mt-3 text-sm text-blue-400 hover:text-blue-300"
          >
            &larr; Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!segment) return null;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="text-sm text-[#ededed]/40 hover:text-[#ededed]/60 transition-colors"
        >
          Dashboard
        </Link>
        <span className="text-sm text-[#ededed]/20 mx-2">/</span>
        <span className="text-sm text-[#ededed]/60">{segment.name}</span>
      </div>

      {/* Segment Header */}
      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 bg-[#141414] border border-[#2a2a2a] rounded-xl flex items-center justify-center text-3xl">
          {segment.icon}
        </div>
        <div>
          <h1 className="text-3xl font-bold">{segment.name}</h1>
          <p className="text-sm text-[#ededed]/40">
            {goals.length} goal{goals.length !== 1 ? "s" : ""} &middot;{" "}
            {actions.filter((a) => a.status === "active").length} active actions
            &middot; {risks.length} risk{risks.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content: Goals */}
        <div className="lg:col-span-2 space-y-6">
          {/* Define Excellent Outcomes Prompt */}
          <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-5">
            <h3 className="text-sm font-medium text-blue-400 mb-1">
              Define Excellent Outcomes
            </h3>
            <p className="text-sm text-[#ededed]/50">
              What does &ldquo;excellent&rdquo; look like for {segment.name} in each time horizon?
              Set goals that stretch you, then break them into milestones and daily actions.
            </p>
          </div>

          {/* Horizon Tabs */}
          <div className="flex items-center gap-1 bg-[#141414] border border-[#2a2a2a] rounded-xl p-1 overflow-x-auto">
            {HORIZONS.map((h) => {
              const count = goalsByHorizon.get(h.value)?.length ?? 0;
              return (
                <button
                  key={h.value}
                  onClick={() => setActiveHorizon(h.value)}
                  className={`flex-shrink-0 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    activeHorizon === h.value
                      ? "bg-blue-500/20 text-blue-400"
                      : "text-[#ededed]/50 hover:text-[#ededed]/70 hover:bg-white/5"
                  }`}
                >
                  {h.value}Y
                  {count > 0 && (
                    <span className="ml-1.5 text-xs opacity-60">({count})</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Goals for Active Horizon */}
          {activeHorizon !== null && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#ededed]">
                  {HORIZONS.find((h) => h.value === activeHorizon)?.label}
                </h2>
                <AddGoalForm segmentId={segmentId} onCreated={fetchData} />
              </div>

              {(goalsByHorizon.get(activeHorizon) ?? []).length === 0 ? (
                <div className="bg-[#141414] border border-dashed border-[#2a2a2a] rounded-xl p-8 text-center">
                  <p className="text-[#ededed]/40 text-sm">
                    No goals for this horizon yet. Add your first goal above.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {(goalsByHorizon.get(activeHorizon) ?? []).map((goal) => (
                    <div
                      key={goal.id}
                      className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden"
                    >
                      {/* Goal header */}
                      <div className="p-4 border-b border-[#2a2a2a]">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-medium text-[#ededed]">
                                {goal.title}
                              </h3>
                              <StatusPill status={goal.status} />
                              <span className="text-xs text-[#ededed]/30 bg-[#2a2a2a] px-2 py-0.5 rounded-full">
                                {goal.type === "quant" ? "Quant" : "Qual"}
                              </span>
                            </div>
                            {goal.description && (
                              <p className="text-sm text-[#ededed]/50 mt-1">
                                {goal.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Milestones */}
                      <div className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-xs uppercase tracking-wider text-[#ededed]/40 font-medium">
                            Milestones
                            {goal.milestones.length > 0 && (
                              <span className="ml-1">
                                ({goal.milestones.filter((m) => m.status === "done").length}/
                                {goal.milestones.length})
                              </span>
                            )}
                          </h4>
                        </div>

                        {goal.milestones.length > 0 ? (
                          <div className="space-y-2 mb-3">
                            {goal.milestones.map((m) => (
                              <MilestoneCheckbox
                                key={m.id}
                                milestone={m}
                                onToggle={handleMilestoneToggle}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#ededed]/30 mb-3">
                            No milestones yet.
                          </p>
                        )}

                        <AddMilestoneForm
                          goalId={goal.id}
                          onCreated={fetchData}
                        />
                      </div>

                      {/* Actions */}
                      {goal.actions.length > 0 && (
                        <div className="px-4 pb-4 pt-0">
                          <h4 className="text-xs uppercase tracking-wider text-[#ededed]/40 font-medium mb-2">
                            Actions
                          </h4>
                          <div className="space-y-1.5">
                            {goal.actions.map((action) => (
                              <div
                                key={action.id}
                                className="flex items-center justify-between text-sm"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                      action.status === "active"
                                        ? "bg-green-400"
                                        : action.status === "completed"
                                          ? "bg-blue-400"
                                          : "bg-[#2a2a2a]"
                                    }`}
                                  />
                                  <span className="text-[#ededed]/70 truncate">
                                    {action.title}
                                  </span>
                                </div>
                                <span className="text-xs text-[#ededed]/30 shrink-0 ml-2">
                                  {action.cadence}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar: Risk Exposure + Standalone Actions */}
        <div className="space-y-6">
          {/* Risk Exposure */}
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-[#ededed]/70 uppercase tracking-wider">
                Risk Exposure
              </h3>
              {risks.length > 0 && (
                <RiskExposureBadge exposure={totalRiskExposure} />
              )}
            </div>

            {risks.length === 0 ? (
              <p className="text-sm text-[#ededed]/30">
                No risks tracked for this segment.
              </p>
            ) : (
              <div className="space-y-3">
                {risks.map((risk) => {
                  const exposure = risk.likelihood * risk.impact;
                  let indicators: string[] = [];
                  try {
                    indicators = JSON.parse(risk.indicatorsJson);
                  } catch {
                    // ignore
                  }

                  return (
                    <div
                      key={risk.id}
                      className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-3"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="text-sm font-medium text-[#ededed]/80">
                          {risk.title}
                        </h4>
                        <StatusPill status={risk.status} />
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[#ededed]/40 mb-2">
                        <span>L:{risk.likelihood}</span>
                        <span>I:{risk.impact}</span>
                        <span className="font-medium text-[#ededed]/60">
                          Exp: {exposure}
                        </span>
                      </div>
                      {indicators.length > 0 && (
                        <div className="space-y-1">
                          {indicators.slice(0, 2).map((ind, i) => (
                            <p
                              key={i}
                              className="text-xs text-[#ededed]/30 flex items-center gap-1.5"
                            >
                              <span className="w-1 h-1 rounded-full bg-[#ededed]/20 shrink-0" />
                              {ind}
                            </p>
                          ))}
                          {indicators.length > 2 && (
                            <p className="text-xs text-[#ededed]/20">
                              +{indicators.length - 2} more
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Standalone Actions (not linked to a goal) */}
          {actions.filter((a) => !a.goalId).length > 0 && (
            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5">
              <h3 className="text-sm font-medium text-[#ededed]/70 uppercase tracking-wider mb-4">
                Segment Actions
              </h3>
              <div className="space-y-2">
                {actions
                  .filter((a) => !a.goalId)
                  .map((action) => (
                    <div
                      key={action.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            action.status === "active"
                              ? "bg-green-400"
                              : action.status === "completed"
                                ? "bg-blue-400"
                                : "bg-[#2a2a2a]"
                          }`}
                        />
                        <span className="text-[#ededed]/70 truncate">
                          {action.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <span className="text-xs text-[#ededed]/30">
                          {action.cadence}
                        </span>
                        <StatusPill status={action.status} />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Quick links */}
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5">
            <h3 className="text-sm font-medium text-[#ededed]/70 uppercase tracking-wider mb-3">
              Quick Links
            </h3>
            <div className="space-y-2">
              <Link
                href="/timeline"
                className="flex items-center gap-2 text-sm text-[#ededed]/50 hover:text-blue-400 transition-colors"
              >
                <span>View Timeline</span>
                <span>&rarr;</span>
              </Link>
              <Link
                href="/risks"
                className="flex items-center gap-2 text-sm text-[#ededed]/50 hover:text-blue-400 transition-colors"
              >
                <span>Risk Register</span>
                <span>&rarr;</span>
              </Link>
              <Link
                href="/checkin/daily"
                className="flex items-center gap-2 text-sm text-[#ededed]/50 hover:text-blue-400 transition-colors"
              >
                <span>Daily Check-in</span>
                <span>&rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
