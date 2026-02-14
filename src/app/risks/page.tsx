"use client";

import { useEffect, useState, useCallback } from "react";

// ── Types ──

interface Segment {
  id: string;
  name: string;
  icon: string;
}

interface Risk {
  id: string;
  segmentId: string | null;
  title: string;
  description: string;
  likelihood: number;
  impact: number;
  indicatorsJson: string;
  mitigationsJson: string;
  reviewCadence: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

type SortField =
  | "title"
  | "likelihood"
  | "impact"
  | "exposure"
  | "status"
  | "reviewCadence"
  | "updatedAt";
type SortDir = "asc" | "desc";
type ViewMode = "table" | "card";

// ── Helpers ──

function parseJsonArray(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function exposure(r: Risk): number {
  return r.likelihood * r.impact;
}

function exposureLevel(score: number): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  if (score >= 15)
    return {
      label: "Critical",
      bg: "bg-red-500/20",
      text: "text-red-400",
      border: "border-red-500/30",
    };
  if (score >= 10)
    return {
      label: "High",
      bg: "bg-orange-500/20",
      text: "text-orange-400",
      border: "border-orange-500/30",
    };
  if (score >= 5)
    return {
      label: "Medium",
      bg: "bg-yellow-500/20",
      text: "text-yellow-400",
      border: "border-yellow-500/30",
    };
  return {
    label: "Low",
    bg: "bg-green-500/20",
    text: "text-green-400",
    border: "border-green-500/30",
  };
}

function statusPill(status: string) {
  switch (status) {
    case "active":
      return "bg-red-500/20 text-red-400 border-red-500/30";
    case "mitigated":
      return "bg-green-500/20 text-green-400 border-green-500/30";
    case "watch":
      return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
    default:
      return "bg-[#2a2a2a] text-[#ededed]/60 border-[#2a2a2a]";
  }
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// ── Skeleton Components ──

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: 7 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 w-full rounded bg-[#2a2a2a]" />
        </td>
      ))}
    </tr>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5 animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="h-5 w-32 rounded bg-[#2a2a2a]" />
        <div className="h-6 w-14 rounded-full bg-[#2a2a2a]" />
      </div>
      <div className="space-y-2">
        <div className="h-4 w-full rounded bg-[#2a2a2a]" />
        <div className="h-4 w-2/3 rounded bg-[#2a2a2a]" />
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

// ── Risk Matrix (5x5) ──

function RiskMatrix({ risks }: { risks: Risk[] }) {
  return (
    <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-6">
      <h3 className="text-sm font-semibold text-[#ededed]/70 uppercase tracking-wider mb-4">
        Risk Matrix
      </h3>
      <div className="flex gap-4">
        {/* Y-axis label */}
        <div className="flex flex-col items-center justify-center">
          <span className="text-[10px] text-[#ededed]/40 writing-mode-vertical [writing-mode:vertical-lr] rotate-180 tracking-widest uppercase">
            Likelihood
          </span>
        </div>

        <div className="flex-1">
          {/* Grid: rows from likelihood 5 (top) to 1 (bottom) */}
          <div className="grid grid-rows-5 gap-1">
            {[5, 4, 3, 2, 1].map((likelihood) => (
              <div key={likelihood} className="flex items-center gap-1">
                <span className="text-[10px] text-[#ededed]/40 w-4 text-right shrink-0">
                  {likelihood}
                </span>
                <div className="grid grid-cols-5 gap-1 flex-1">
                  {[1, 2, 3, 4, 5].map((impact) => {
                    const cellExposure = likelihood * impact;
                    const level = exposureLevel(cellExposure);
                    const cellRisks = risks.filter(
                      (r) =>
                        r.likelihood === likelihood && r.impact === impact
                    );

                    return (
                      <div
                        key={impact}
                        className={`relative aspect-square rounded-md border ${level.border} ${level.bg} flex items-center justify-center min-h-[36px]`}
                        title={
                          cellRisks.length > 0
                            ? cellRisks.map((r) => r.title).join(", ")
                            : `L${likelihood} x I${impact} = ${cellExposure}`
                        }
                      >
                        {cellRisks.length > 0 && (
                          <div className="flex flex-wrap gap-0.5 items-center justify-center p-0.5">
                            {cellRisks.map((r) => (
                              <div
                                key={r.id}
                                className={`w-3 h-3 rounded-full ${
                                  r.status === "active"
                                    ? "bg-red-400"
                                    : r.status === "watch"
                                      ? "bg-yellow-400"
                                      : "bg-green-400"
                                } ring-1 ring-black/30`}
                                title={r.title}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* X-axis labels */}
          <div className="flex items-center gap-1 mt-1 ml-5">
            {[1, 2, 3, 4, 5].map((impact) => (
              <div key={impact} className="flex-1 text-center">
                <span className="text-[10px] text-[#ededed]/40">{impact}</span>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-[#ededed]/40 text-center mt-1 uppercase tracking-widest">
            Impact
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-[#2a2a2a]">
        <span className="text-[10px] text-[#ededed]/40">Legend:</span>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-400" />
          <span className="text-[10px] text-[#ededed]/50">Active</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-yellow-400" />
          <span className="text-[10px] text-[#ededed]/50">Watch</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-green-400" />
          <span className="text-[10px] text-[#ededed]/50">Mitigated</span>
        </div>
      </div>
    </div>
  );
}

// ── Add / Edit Risk Form ──

interface RiskFormData {
  title: string;
  description: string;
  segmentId: string;
  likelihood: number;
  impact: number;
  indicators: string;
  mitigations: string;
  reviewCadence: string;
  status: string;
}

function RiskForm({
  segments,
  initial,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  segments: Segment[];
  initial?: RiskFormData;
  onSubmit: (data: RiskFormData) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}) {
  const [form, setForm] = useState<RiskFormData>(
    initial ?? {
      title: "",
      description: "",
      segmentId: "",
      likelihood: 3,
      impact: 3,
      indicators: "",
      mitigations: "",
      reviewCadence: "weekly",
      status: "active",
    }
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(form);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Title */}
      <div>
        <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
          Title *
        </label>
        <input
          type="text"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          placeholder="What could go wrong?"
          required
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
          Description
        </label>
        <textarea
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={3}
          className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 resize-none focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          placeholder="Describe the risk in detail..."
        />
      </div>

      {/* Row: Segment + Status */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
            Segment
          </label>
          <select
            value={form.segmentId}
            onChange={(e) => setForm({ ...form, segmentId: e.target.value })}
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          >
            <option value="">No segment</option>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
            Status
          </label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          >
            <option value="active">Active</option>
            <option value="mitigated">Mitigated</option>
            <option value="watch">Watch</option>
          </select>
        </div>
      </div>

      {/* Row: Likelihood + Impact + Review Cadence */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
            Likelihood (1-5)
          </label>
          <select
            value={form.likelihood}
            onChange={(e) =>
              setForm({ ...form, likelihood: Number(e.target.value) })
            }
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
            Impact (1-5)
          </label>
          <select
            value={form.impact}
            onChange={(e) =>
              setForm({ ...form, impact: Number(e.target.value) })
            }
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
            Review Cadence
          </label>
          <select
            value={form.reviewCadence}
            onChange={(e) =>
              setForm({ ...form, reviewCadence: e.target.value })
            }
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
      </div>

      {/* Exposure preview */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-[#ededed]/50">Exposure:</span>
        <span
          className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${exposureLevel(form.likelihood * form.impact).bg} ${exposureLevel(form.likelihood * form.impact).text} ${exposureLevel(form.likelihood * form.impact).border}`}
        >
          {form.likelihood * form.impact}{" "}
          {exposureLevel(form.likelihood * form.impact).label}
        </span>
      </div>

      {/* Indicators */}
      <div>
        <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
          Indicators (comma-separated)
        </label>
        <input
          type="text"
          value={form.indicators}
          onChange={(e) => setForm({ ...form, indicators: e.target.value })}
          className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          placeholder="Warning sign 1, Warning sign 2, ..."
        />
      </div>

      {/* Mitigations */}
      <div>
        <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
          Mitigations (comma-separated)
        </label>
        <input
          type="text"
          value={form.mitigations}
          onChange={(e) => setForm({ ...form, mitigations: e.target.value })}
          className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
          placeholder="Mitigation plan 1, Mitigation plan 2, ..."
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting || !form.title.trim()}
          className="px-5 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? "Saving..." : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2 rounded-lg bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

// ── Delete Confirmation Modal ──

function DeleteConfirm({
  riskTitle,
  onConfirm,
  onCancel,
}: {
  riskTitle: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <div className="relative bg-[#141414] border border-[#2a2a2a] rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
        <h3 className="text-lg font-semibold text-[#ededed] mb-2">
          Delete Risk
        </h3>
        <p className="text-sm text-[#ededed]/60 mb-6">
          Are you sure you want to delete &ldquo;{riskTitle}&rdquo;? This action
          cannot be undone.
        </p>
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Generate Mitigations Panel ──

function GenerateMitigationsPanel({
  risk,
  onClose,
}: {
  risk: Risk;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const message = `I have a risk in my life plan that I need help mitigating. Here are the details:

Title: ${risk.title}
Description: ${risk.description || "No description provided"}
Likelihood: ${risk.likelihood}/5
Impact: ${risk.impact}/5
Exposure Score: ${exposure(risk)}/25 (${exposureLevel(exposure(risk)).label})
Current Status: ${risk.status}
Current Indicators: ${parseJsonArray(risk.indicatorsJson).join(", ") || "None defined"}
Current Mitigations: ${parseJsonArray(risk.mitigationsJson).join(", ") || "None defined"}

Please suggest specific, actionable mitigation strategies for this risk. Include both preventive measures and contingency plans. Be concrete and practical.`;

      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const data = await res.json();
      setSuggestions(data.coachMessage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate mitigations"
      );
    } finally {
      setLoading(false);
    }
  }, [risk]);

  useEffect(() => {
    generate();
  }, [generate]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-[#141414] border border-[#2a2a2a] rounded-xl p-6 max-w-2xl w-full mx-4 shadow-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[#ededed]">
            AI Mitigation Suggestions
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#2a2a2a] text-[#ededed]/50 hover:text-[#ededed] hover:bg-[#333] flex items-center justify-center transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <p className="text-xs text-[#ededed]/40 mb-4">
          For: <span className="text-[#ededed]/70">{risk.title}</span>
        </p>

        {loading && (
          <div className="flex items-center gap-3 py-8 justify-center">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce [animation-delay:-0.3s]" />
              <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce [animation-delay:-0.15s]" />
              <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" />
            </div>
            <span className="text-sm text-[#ededed]/50">
              Generating mitigation strategies...
            </span>
          </div>
        )}

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
            <p className="text-sm text-red-400">{error}</p>
            <button
              onClick={generate}
              className="mt-2 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {suggestions && (
          <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-4">
            <div className="whitespace-pre-wrap text-sm text-[#ededed]/80 leading-relaxed">
              {suggestions}
            </div>
          </div>
        )}

        <p className="text-[10px] text-[#ededed]/20 mt-4 text-center">
          AI-generated suggestions. Review and adapt before implementing.
        </p>
      </div>
    </div>
  );
}

// ── Main Component ──

export default function RisksPage() {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // View & filter state
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterSegment, setFilterSegment] = useState("all");
  const [sortField, setSortField] = useState<SortField>("exposure");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // UI state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRiskId, setEditingRiskId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Risk | null>(null);
  const [mitigationTarget, setMitigationTarget] = useState<Risk | null>(null);

  // Inline editing state
  const [inlineEdits, setInlineEdits] = useState<
    Record<string, { likelihood?: number; impact?: number; status?: string }>
  >({});

  // ── Fetch Data ──

  const fetchData = useCallback(async () => {
    try {
      const [risksRes, segmentsRes] = await Promise.all([
        fetch("/api/risks"),
        fetch("/api/segments"),
      ]);

      if (!risksRes.ok || !segmentsRes.ok) {
        throw new Error("Failed to fetch data");
      }

      const [risksData, segmentsData] = await Promise.all([
        risksRes.json(),
        segmentsRes.json(),
      ]);

      setRisks(risksData);
      setSegments(segmentsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Filtering ──

  const filtered = risks.filter((r) => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (filterSegment !== "all" && (r.segmentId ?? "") !== filterSegment)
      return false;
    return true;
  });

  // ── Sorting ──

  const sorted = [...filtered].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortField) {
      case "title":
        return dir * a.title.localeCompare(b.title);
      case "likelihood":
        return dir * (a.likelihood - b.likelihood);
      case "impact":
        return dir * (a.impact - b.impact);
      case "exposure":
        return dir * (exposure(a) - exposure(b));
      case "status":
        return dir * a.status.localeCompare(b.status);
      case "reviewCadence":
        return dir * a.reviewCadence.localeCompare(b.reviewCadence);
      case "updatedAt":
        return (
          dir *
          (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime())
        );
      default:
        return 0;
    }
  });

  // ── Stats ──

  const totalExposure = risks.reduce((sum, r) => sum + exposure(r), 0);
  const criticalCount = risks.filter((r) => exposure(r) >= 15).length;
  const mitigatedCount = risks.filter((r) => r.status === "mitigated").length;
  const avgExposure =
    risks.length > 0
      ? Math.round((totalExposure / risks.length) * 10) / 10
      : 0;

  // ── Column sort toggle ──

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const sortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDir === "asc" ? " \u2191" : " \u2193";
  };

  // ── Segment lookup ──

  const segmentName = (id: string | null): string => {
    if (!id) return "--";
    const seg = segments.find((s) => s.id === id);
    return seg ? `${seg.icon} ${seg.name}` : "--";
  };

  // ── Create Risk ──

  const handleCreate = async (formData: RiskFormData) => {
    const indicatorsArr = formData.indicators
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mitigationsArr = formData.mitigations
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const body = {
      title: formData.title,
      description: formData.description,
      segmentId: formData.segmentId || undefined,
      likelihood: formData.likelihood,
      impact: formData.impact,
      indicatorsJson: JSON.stringify(indicatorsArr),
      mitigationsJson: JSON.stringify(mitigationsArr),
      reviewCadence: formData.reviewCadence,
      status: formData.status,
    };

    const res = await fetch("/api/risks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error("Failed to create risk");

    setShowAddForm(false);
    await fetchData();
  };

  // ── Update Risk (full form) ──

  const handleUpdate = async (riskId: string, formData: RiskFormData) => {
    const indicatorsArr = formData.indicators
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mitigationsArr = formData.mitigations
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const body = {
      title: formData.title,
      description: formData.description,
      segmentId: formData.segmentId || null,
      likelihood: formData.likelihood,
      impact: formData.impact,
      indicatorsJson: JSON.stringify(indicatorsArr),
      mitigationsJson: JSON.stringify(mitigationsArr),
      reviewCadence: formData.reviewCadence,
      status: formData.status,
    };

    const res = await fetch(`/api/risks/${riskId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) throw new Error("Failed to update risk");

    setEditingRiskId(null);
    await fetchData();
  };

  // ── Inline Update (quick field changes) ──

  const handleInlineUpdate = async (
    riskId: string,
    field: string,
    value: number | string
  ) => {
    // Optimistic update
    setRisks((prev) =>
      prev.map((r) => (r.id === riskId ? { ...r, [field]: value } : r))
    );

    try {
      const res = await fetch(`/api/risks/${riskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });

      if (!res.ok) throw new Error("Failed to update");

      // Clear inline edit state
      setInlineEdits((prev) => {
        const next = { ...prev };
        delete next[riskId];
        return next;
      });
    } catch {
      // Revert on failure
      await fetchData();
    }
  };

  // ── Delete Risk ──

  const handleDelete = async (riskId: string) => {
    const res = await fetch(`/api/risks/${riskId}`, {
      method: "DELETE",
    });

    if (!res.ok) throw new Error("Failed to delete risk");

    setDeleteTarget(null);
    setExpandedId(null);
    await fetchData();
  };

  // ── Risk to form data conversion ──

  const riskToFormData = (r: Risk): RiskFormData => ({
    title: r.title,
    description: r.description,
    segmentId: r.segmentId ?? "",
    likelihood: r.likelihood,
    impact: r.impact,
    indicators: parseJsonArray(r.indicatorsJson).join(", "),
    mitigations: parseJsonArray(r.mitigationsJson).join(", "),
    reviewCadence: r.reviewCadence,
    status: r.status,
  });

  // ── Error State ──

  if (error) {
    return (
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Risk Register</h1>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load risks</p>
          <p className="text-sm text-red-400/70">{error}</p>
          <button
            onClick={() => {
              setError(null);
              setLoading(true);
              fetchData();
            }}
            className="mt-3 text-sm text-blue-400 hover:text-blue-300 transition-colors"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Risk Register</h1>
          <p className="text-sm text-[#ededed]/50 mt-1">
            Total exposure score:{" "}
            <span className="text-[#ededed]/80 font-semibold">
              {totalExposure}
            </span>
          </p>
        </div>
        <button
          onClick={() => {
            setShowAddForm(true);
            setEditingRiskId(null);
          }}
          className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors flex items-center gap-2"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add Risk
        </button>
      </div>

      {/* Summary Stats */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonStat key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Total Risks
            </p>
            <p className="text-2xl font-bold text-blue-400">{risks.length}</p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Critical
            </p>
            <p className="text-2xl font-bold text-red-400">{criticalCount}</p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Mitigated
            </p>
            <p className="text-2xl font-bold text-green-400">
              {mitigatedCount}
            </p>
          </div>
          <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-1">
              Avg Exposure
            </p>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold text-[#ededed]">{avgExposure}</p>
              {avgExposure > 0 && (
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium border ${exposureLevel(avgExposure).bg} ${exposureLevel(avgExposure).text} ${exposureLevel(avgExposure).border}`}
                >
                  {exposureLevel(avgExposure).label}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Risk Form */}
      {showAddForm && (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-[#ededed] mb-4">
            Add New Risk
          </h2>
          <RiskForm
            segments={segments}
            onSubmit={handleCreate}
            onCancel={() => setShowAddForm(false)}
            submitLabel="Create Risk"
          />
        </div>
      )}

      {/* Risk Matrix */}
      {!loading && risks.length > 0 && (
        <div className="mb-6">
          <RiskMatrix risks={filtered} />
        </div>
      )}

      {/* Filters & View Toggle */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        {/* Status filter */}
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="mitigated">Mitigated</option>
          <option value="watch">Watch</option>
        </select>

        {/* Segment filter */}
        <select
          value={filterSegment}
          onChange={(e) => setFilterSegment(e.target.value)}
          className="bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50"
        >
          <option value="all">All Segments</option>
          {segments.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon} {s.name}
            </option>
          ))}
        </select>

        <div className="flex-1" />

        {/* View mode toggle */}
        <div className="flex items-center bg-[#141414] border border-[#2a2a2a] rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode("table")}
            className={`px-3 py-2 text-sm transition-colors ${
              viewMode === "table"
                ? "bg-blue-500 text-white"
                : "text-[#ededed]/50 hover:text-[#ededed]"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
            </svg>
          </button>
          <button
            onClick={() => setViewMode("card")}
            className={`px-3 py-2 text-sm transition-colors ${
              viewMode === "card"
                ? "bg-blue-500 text-white"
                : "text-[#ededed]/50 hover:text-[#ededed]"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="6" rx="1" />
              <rect x="3" y="13" width="18" height="6" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && viewMode === "table" && (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden">
          <table className="w-full">
            <tbody>
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonRow key={i} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {loading && viewMode === "card" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && sorted.length === 0 && (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-12 text-center">
          <p className="text-[#ededed]/50 text-lg mb-1">
            {risks.length === 0
              ? "No risks registered yet."
              : "No risks match the current filters."}
          </p>
          <p className="text-[#ededed]/30 text-sm">
            {risks.length === 0
              ? "Click \"Add Risk\" to register your first risk."
              : "Try adjusting your filters."}
          </p>
        </div>
      )}

      {/* ── TABLE VIEW ── */}
      {!loading && sorted.length > 0 && viewMode === "table" && (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#2a2a2a]">
                  {[
                    { field: "title" as SortField, label: "Title" },
                    { field: "likelihood" as SortField, label: "Likelihood" },
                    { field: "impact" as SortField, label: "Impact" },
                    { field: "exposure" as SortField, label: "Exposure" },
                    { field: "status" as SortField, label: "Status" },
                    {
                      field: "reviewCadence" as SortField,
                      label: "Review",
                    },
                    { field: "updatedAt" as SortField, label: "Updated" },
                  ].map(({ field, label }) => (
                    <th
                      key={field}
                      onClick={() => toggleSort(field)}
                      className="px-4 py-3 text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold cursor-pointer hover:text-[#ededed]/80 transition-colors select-none"
                    >
                      {label}
                      {sortIcon(field)}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2a2a2a]/50">
                {sorted.map((risk) => {
                  const exp = exposure(risk);
                  const level = exposureLevel(exp);
                  const isExpanded = expandedId === risk.id;
                  const isEditing = editingRiskId === risk.id;
                  const indicators = parseJsonArray(risk.indicatorsJson);
                  const mitigations = parseJsonArray(risk.mitigationsJson);
                  const inlineEdit = inlineEdits[risk.id];

                  return (
                    <tr key={risk.id} className="group">
                      <td colSpan={8} className="p-0">
                        {/* Main row */}
                        <div
                          className={`flex items-center cursor-pointer hover:bg-white/[0.02] transition-colors ${isExpanded ? "bg-white/[0.02]" : ""}`}
                          onClick={() =>
                            setExpandedId(isExpanded ? null : risk.id)
                          }
                        >
                          <div className="px-4 py-3 flex-1 min-w-[200px]">
                            <p className="font-medium text-[#ededed] truncate">
                              {risk.title}
                            </p>
                            <p className="text-xs text-[#ededed]/40 mt-0.5">
                              {segmentName(risk.segmentId)}
                            </p>
                          </div>

                          {/* Likelihood (inline editable) */}
                          <div
                            className="px-4 py-3 w-[100px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={inlineEdit?.likelihood ?? risk.likelihood}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setInlineEdits((prev) => ({
                                  ...prev,
                                  [risk.id]: {
                                    ...prev[risk.id],
                                    likelihood: val,
                                  },
                                }));
                                handleInlineUpdate(
                                  risk.id,
                                  "likelihood",
                                  val
                                );
                              }}
                              className="bg-transparent border border-transparent hover:border-[#2a2a2a] rounded px-1 py-0.5 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 cursor-pointer w-full"
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option
                                  key={n}
                                  value={n}
                                  className="bg-[#141414]"
                                >
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Impact (inline editable) */}
                          <div
                            className="px-4 py-3 w-[100px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={inlineEdit?.impact ?? risk.impact}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setInlineEdits((prev) => ({
                                  ...prev,
                                  [risk.id]: {
                                    ...prev[risk.id],
                                    impact: val,
                                  },
                                }));
                                handleInlineUpdate(risk.id, "impact", val);
                              }}
                              className="bg-transparent border border-transparent hover:border-[#2a2a2a] rounded px-1 py-0.5 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 cursor-pointer w-full"
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option
                                  key={n}
                                  value={n}
                                  className="bg-[#141414]"
                                >
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Exposure */}
                          <div className="px-4 py-3 w-[110px]">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${level.bg} ${level.text} ${level.border}`}
                            >
                              {exp}
                              <span className="font-normal opacity-70">
                                {level.label}
                              </span>
                            </span>
                          </div>

                          {/* Status (inline editable) */}
                          <div
                            className="px-4 py-3 w-[120px]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <select
                              value={inlineEdit?.status ?? risk.status}
                              onChange={(e) => {
                                const val = e.target.value;
                                setInlineEdits((prev) => ({
                                  ...prev,
                                  [risk.id]: {
                                    ...prev[risk.id],
                                    status: val,
                                  },
                                }));
                                handleInlineUpdate(risk.id, "status", val);
                              }}
                              className={`text-xs font-medium px-2 py-1 rounded-full border cursor-pointer focus:outline-none ${statusPill(inlineEdit?.status ?? risk.status)}`}
                            >
                              <option
                                value="active"
                                className="bg-[#141414] text-[#ededed]"
                              >
                                Active
                              </option>
                              <option
                                value="mitigated"
                                className="bg-[#141414] text-[#ededed]"
                              >
                                Mitigated
                              </option>
                              <option
                                value="watch"
                                className="bg-[#141414] text-[#ededed]"
                              >
                                Watch
                              </option>
                            </select>
                          </div>

                          {/* Review Cadence */}
                          <div className="px-4 py-3 w-[100px]">
                            <span className="text-xs text-[#ededed]/50 capitalize">
                              {risk.reviewCadence}
                            </span>
                          </div>

                          {/* Updated */}
                          <div className="px-4 py-3 w-[120px]">
                            <span className="text-xs text-[#ededed]/50">
                              {formatDate(risk.updatedAt)}
                            </span>
                          </div>

                          {/* Actions */}
                          <div
                            className="px-4 py-3 w-[100px] flex items-center gap-1 justify-end"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => setMitigationTarget(risk)}
                              title="Generate mitigations"
                              className="w-7 h-7 rounded-lg text-[#ededed]/30 hover:text-blue-400 hover:bg-blue-500/10 flex items-center justify-center transition-colors"
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M12 2a4 4 0 0 0-4 4c0 2 2 3 2 6h4c0-3 2-4 2-6a4 4 0 0 0-4-4z" />
                                <line x1="10" y1="16" x2="14" y2="16" />
                                <line x1="10" y1="19" x2="14" y2="19" />
                                <line x1="11" y1="22" x2="13" y2="22" />
                              </svg>
                            </button>
                            <button
                              onClick={() => setDeleteTarget(risk)}
                              title="Delete risk"
                              className="w-7 h-7 rounded-lg text-[#ededed]/30 hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors"
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                <path d="M10 11v6" />
                                <path d="M14 11v6" />
                                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                              </svg>
                            </button>
                          </div>
                        </div>

                        {/* Expanded details */}
                        {isExpanded && !isEditing && (
                          <div className="px-6 pb-5 pt-2 border-t border-[#2a2a2a]/30 bg-white/[0.01]">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                              {/* Description */}
                              <div>
                                <h4 className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-2">
                                  Description
                                </h4>
                                <p className="text-sm text-[#ededed]/70 leading-relaxed">
                                  {risk.description || "No description."}
                                </p>
                              </div>

                              {/* Indicators */}
                              <div>
                                <h4 className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-2">
                                  Indicators
                                </h4>
                                {indicators.length > 0 ? (
                                  <ul className="space-y-1">
                                    {indicators.map((ind, i) => (
                                      <li
                                        key={i}
                                        className="flex items-start gap-2 text-sm text-[#ededed]/70"
                                      >
                                        <span className="text-yellow-400 mt-0.5 shrink-0">
                                          &bull;
                                        </span>
                                        {ind}
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-sm text-[#ededed]/30">
                                    No indicators defined.
                                  </p>
                                )}
                              </div>

                              {/* Mitigations */}
                              <div>
                                <h4 className="text-xs text-[#ededed]/50 uppercase tracking-wider mb-2">
                                  Mitigations
                                </h4>
                                {mitigations.length > 0 ? (
                                  <ul className="space-y-1">
                                    {mitigations.map((mit, i) => (
                                      <li
                                        key={i}
                                        className="flex items-start gap-2 text-sm text-[#ededed]/70"
                                      >
                                        <span className="text-green-400 mt-0.5 shrink-0">
                                          &bull;
                                        </span>
                                        {mit}
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-sm text-[#ededed]/30">
                                    No mitigations defined.
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#2a2a2a]/30">
                              <button
                                onClick={() => setEditingRiskId(risk.id)}
                                className="text-xs px-3 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                              >
                                Edit Risk
                              </button>
                              <button
                                onClick={() => setMitigationTarget(risk)}
                                className="text-xs px-3 py-1.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
                              >
                                Generate Mitigations
                              </button>
                              <button
                                onClick={() => setDeleteTarget(risk)}
                                className="text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Inline edit form */}
                        {isExpanded && isEditing && (
                          <div className="px-6 pb-5 pt-2 border-t border-[#2a2a2a]/30 bg-white/[0.01]">
                            <h4 className="text-sm font-semibold text-[#ededed] mb-3">
                              Edit Risk
                            </h4>
                            <RiskForm
                              segments={segments}
                              initial={riskToFormData(risk)}
                              onSubmit={(data) => handleUpdate(risk.id, data)}
                              onCancel={() => setEditingRiskId(null)}
                              submitLabel="Save Changes"
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── CARD VIEW ── */}
      {!loading && sorted.length > 0 && viewMode === "card" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sorted.map((risk) => {
            const exp = exposure(risk);
            const level = exposureLevel(exp);
            const isExpanded = expandedId === risk.id;
            const isEditing = editingRiskId === risk.id;
            const indicators = parseJsonArray(risk.indicatorsJson);
            const mitigations = parseJsonArray(risk.mitigationsJson);

            return (
              <div
                key={risk.id}
                className={`bg-[#141414] border rounded-xl overflow-hidden transition-colors ${
                  isExpanded ? "border-blue-500/30" : "border-[#2a2a2a]"
                }`}
              >
                {/* Card header */}
                <div
                  className="p-5 cursor-pointer hover:bg-white/[0.02] transition-colors"
                  onClick={() =>
                    setExpandedId(isExpanded ? null : risk.id)
                  }
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-[#ededed] text-sm leading-tight pr-2">
                      {risk.title}
                    </h3>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${level.bg} ${level.text} ${level.border}`}
                    >
                      {exp}
                    </span>
                  </div>

                  {/* Heat map dot indicator */}
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[#ededed]/40">L</span>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className={`w-2.5 h-2.5 rounded-sm ${
                              n <= risk.likelihood
                                ? "bg-red-500/80"
                                : "bg-[#2a2a2a]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[#ededed]/40">I</span>
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className={`w-2.5 h-2.5 rounded-sm ${
                              n <= risk.impact
                                ? "bg-orange-500/80"
                                : "bg-[#2a2a2a]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Status + segment */}
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${statusPill(risk.status)}`}
                    >
                      {risk.status}
                    </span>
                    <span className="text-[10px] text-[#ededed]/30">
                      {segmentName(risk.segmentId)}
                    </span>
                  </div>
                </div>

                {/* Expanded card content */}
                {isExpanded && !isEditing && (
                  <div className="px-5 pb-5 border-t border-[#2a2a2a]/50 pt-4">
                    {/* Description */}
                    {risk.description && (
                      <p className="text-sm text-[#ededed]/60 mb-4 leading-relaxed">
                        {risk.description}
                      </p>
                    )}

                    {/* Indicators */}
                    <div className="mb-3">
                      <h4 className="text-[10px] text-[#ededed]/40 uppercase tracking-wider mb-1.5">
                        Indicators
                      </h4>
                      {indicators.length > 0 ? (
                        <ul className="space-y-1">
                          {indicators.map((ind, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs text-[#ededed]/60"
                            >
                              <span className="text-yellow-400 mt-0.5 shrink-0">
                                &bull;
                              </span>
                              {ind}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#ededed]/20">
                          None defined
                        </p>
                      )}
                    </div>

                    {/* Mitigations */}
                    <div className="mb-4">
                      <h4 className="text-[10px] text-[#ededed]/40 uppercase tracking-wider mb-1.5">
                        Mitigations
                      </h4>
                      {mitigations.length > 0 ? (
                        <ul className="space-y-1">
                          {mitigations.map((mit, i) => (
                            <li
                              key={i}
                              className="flex items-start gap-2 text-xs text-[#ededed]/60"
                            >
                              <span className="text-green-400 mt-0.5 shrink-0">
                                &bull;
                              </span>
                              {mit}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[#ededed]/20">
                          None defined
                        </p>
                      )}
                    </div>

                    {/* Card actions */}
                    <div className="flex items-center gap-2 pt-3 border-t border-[#2a2a2a]/30">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingRiskId(risk.id);
                        }}
                        className="text-[10px] px-2.5 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMitigationTarget(risk);
                        }}
                        className="text-[10px] px-2.5 py-1.5 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
                      >
                        AI Mitigations
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(risk);
                        }}
                        className="text-[10px] px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                {/* Card edit form */}
                {isExpanded && isEditing && (
                  <div className="px-5 pb-5 border-t border-[#2a2a2a]/50 pt-4">
                    <RiskForm
                      segments={segments}
                      initial={riskToFormData(risk)}
                      onSubmit={(data) => handleUpdate(risk.id, data)}
                      onCancel={() => setEditingRiskId(null)}
                      submitLabel="Save Changes"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <DeleteConfirm
          riskTitle={deleteTarget.title}
          onConfirm={() => handleDelete(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {/* Generate Mitigations Modal */}
      {mitigationTarget && (
        <GenerateMitigationsPanel
          risk={mitigationTarget}
          onClose={() => setMitigationTarget(null)}
        />
      )}
    </div>
  );
}
