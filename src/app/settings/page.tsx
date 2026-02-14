"use client";

import { useEffect, useState, useCallback } from "react";

// ── Types ──

interface Profile {
  id: string;
  displayName: string | null;
  personalityProfileJson: string;
}

interface Segment {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
  _count: { metrics: number };
}

interface MetricDefinition {
  id: string;
  name: string;
  unit: string;
  type: string;
  direction: string;
  segmentId: string | null;
}

// ── Section Wrapper ──

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-6">
      <h2 className="text-lg font-semibold text-[#ededed] mb-1">{title}</h2>
      {description && (
        <p className="text-sm text-[#ededed]/40 mb-5">{description}</p>
      )}
      {!description && <div className="mb-5" />}
      {children}
    </section>
  );
}

// ── Delete Confirmation Modal ──

function ConfirmModal({
  title,
  message,
  confirmLabel,
  confirmClassName,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  confirmClassName?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <div className="relative bg-[#141414] border border-[#2a2a2a] rounded-xl p-6 max-w-md w-full mx-4 shadow-2xl">
        <h3 className="text-lg font-semibold text-[#ededed] mb-2">{title}</h3>
        <p className="text-sm text-[#ededed]/60 mb-6">{message}</p>
        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 rounded-lg text-white text-sm font-medium transition-colors ${
              confirmClassName ?? "bg-red-500 hover:bg-red-600"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Horizons Info ──

const HORIZONS = [
  {
    years: 20,
    label: "20-Year Vision",
    description: "Your north star. Where do you see yourself in two decades?",
  },
  {
    years: 10,
    label: "10-Year Targets",
    description:
      "Major life milestones: career apex, financial independence, family.",
  },
  {
    years: 5,
    label: "5-Year Plan",
    description: "Strategic objectives that bridge the gap from dreams to reality.",
  },
  {
    years: 3,
    label: "3-Year Goals",
    description: "Tangible, measurable achievements you can work backward from.",
  },
  {
    years: 1,
    label: "1-Year Objectives",
    description: "Immediate priorities. What you can ship this year.",
  },
];

// ── Main Component ──

export default function SettingsPage() {
  // ── Profile State ──
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileNotes, setProfileNotes] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // ── Segments State ──
  const [segments, setSegments] = useState<Segment[]>([]);
  const [newSegName, setNewSegName] = useState("");
  const [newSegIcon, setNewSegIcon] = useState("");
  const [segmentSaving, setSegmentSaving] = useState(false);
  const [deleteSegTarget, setDeleteSegTarget] = useState<Segment | null>(null);
  const [segmentDeleting, setSegmentDeleting] = useState(false);

  // ── Metrics State ──
  const [metrics, setMetrics] = useState<MetricDefinition[]>([]);
  const [newMetricName, setNewMetricName] = useState("");
  const [newMetricUnit, setNewMetricUnit] = useState("");
  const [newMetricType, setNewMetricType] = useState("number");
  const [newMetricDirection, setNewMetricDirection] = useState("neutral");
  const [newMetricSegmentId, setNewMetricSegmentId] = useState("");
  const [metricSaving, setMetricSaving] = useState(false);

  // ── Data State ──
  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetConfirm1, setResetConfirm1] = useState(false);
  const [resetConfirm2, setResetConfirm2] = useState(false);

  // ── Loading ──
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Toast ──
  const [toast, setToast] = useState<string | null>(null);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  }

  // ── Fetch All Data ──

  const fetchData = useCallback(async () => {
    try {
      const [profileRes, segRes, metricRes] = await Promise.all([
        fetch("/api/profile"),
        fetch("/api/segments"),
        fetch("/api/metrics"),
      ]);

      if (!profileRes.ok || !segRes.ok || !metricRes.ok) {
        throw new Error("Failed to load settings data");
      }

      const [profileData, segData, metricData] = await Promise.all([
        profileRes.json(),
        segRes.json(),
        metricRes.json(),
      ]);

      setProfile(profileData);
      setProfileName(profileData.displayName ?? "");
      try {
        const parsed = JSON.parse(profileData.personalityProfileJson || "{}");
        setProfileNotes(parsed.notes ?? "");
      } catch {
        setProfileNotes("");
      }

      setSegments(segData);
      setMetrics(metricData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Profile Handlers ──

  const handleSaveProfile = async () => {
    setProfileSaving(true);
    setProfileSaved(false);
    try {
      const personalityProfileJson = JSON.stringify({
        coachingStyle: "blunt-autonomy",
        notes: profileNotes,
      });

      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profileName || null,
          personalityProfileJson,
        }),
      });

      if (!res.ok) throw new Error("Failed to save profile");

      const updated = await res.json();
      setProfile(updated);
      setProfileSaved(true);
      showToast("Profile saved");
      setTimeout(() => setProfileSaved(false), 2000);
    } catch {
      showToast("Failed to save profile");
    } finally {
      setProfileSaving(false);
    }
  };

  // ── Segment Handlers ──

  const handleAddSegment = async () => {
    if (!newSegName.trim()) return;
    setSegmentSaving(true);
    try {
      const res = await fetch("/api/segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSegName.trim(),
          icon: newSegIcon.trim() || "📌",
          sortOrder: segments.length + 1,
        }),
      });

      if (!res.ok) throw new Error("Failed to create segment");

      setNewSegName("");
      setNewSegIcon("");
      showToast("Segment created");
      await fetchData();
    } catch {
      showToast("Failed to create segment");
    } finally {
      setSegmentSaving(false);
    }
  };

  const handleDeleteSegment = async (segmentId: string) => {
    setSegmentDeleting(true);
    try {
      const res = await fetch(`/api/segments/${segmentId}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete segment");

      setDeleteSegTarget(null);
      showToast("Segment deleted");
      await fetchData();
    } catch {
      showToast("Failed to delete segment. It may have linked goals or metrics.");
    } finally {
      setSegmentDeleting(false);
    }
  };

  const moveSegment = (index: number, direction: "up" | "down") => {
    const newSegments = [...segments];
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= newSegments.length) return;
    [newSegments[index], newSegments[swapIndex]] = [
      newSegments[swapIndex],
      newSegments[index],
    ];
    setSegments(newSegments);
  };

  // ── Metric Handlers ──

  const handleAddMetric = async () => {
    if (!newMetricName.trim()) return;
    setMetricSaving(true);
    try {
      const body: Record<string, string | null> = {
        name: newMetricName.trim(),
        unit: newMetricUnit.trim(),
        type: newMetricType,
        direction: newMetricDirection,
        segmentId: newMetricSegmentId || null,
      };

      const res = await fetch("/api/metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("Failed to create metric");

      setNewMetricName("");
      setNewMetricUnit("");
      setNewMetricType("number");
      setNewMetricDirection("neutral");
      setNewMetricSegmentId("");
      showToast("Metric created");
      await fetchData();
    } catch {
      showToast("Failed to create metric");
    } finally {
      setMetricSaving(false);
    }
  };

  // ── Data Handlers ──

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/settings/export");
      if (!res.ok) throw new Error("Export failed");

      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lifeos-export-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Data exported");
    } catch {
      showToast("Failed to export data");
    } finally {
      setExporting(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/settings/reset", {
        method: "POST",
      });

      if (!res.ok) throw new Error("Reset failed");

      setResetConfirm1(false);
      setResetConfirm2(false);
      showToast("All data reset and re-seeded");
      await fetchData();
    } catch {
      showToast("Failed to reset data");
    } finally {
      setResetting(false);
    }
  };

  // ── Segment lookup ──

  const segmentName = (id: string | null): string => {
    if (!id) return "None";
    const seg = segments.find((s) => s.id === id);
    return seg ? `${seg.icon} ${seg.name}` : "Unknown";
  };

  // ── Loading / Error States ──

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Settings</h1>
        <div className="space-y-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-6 animate-pulse"
            >
              <div className="h-5 w-40 bg-[#2a2a2a] rounded mb-4" />
              <div className="space-y-3">
                <div className="h-4 w-full bg-[#2a2a2a] rounded" />
                <div className="h-4 w-2/3 bg-[#2a2a2a] rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Settings</h1>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Failed to load settings</p>
          <p className="text-sm text-red-400/70">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Settings</h1>

      <div className="space-y-6">
        {/* ── Profile Section ── */}
        <Section
          title="Profile"
          description="Your display name and personality preferences for the AI coach."
        >
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="What should the coach call you?"
                className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
                Personality / Coaching Notes
              </label>
              <textarea
                value={profileNotes}
                onChange={(e) => setProfileNotes(e.target.value)}
                rows={3}
                placeholder="How should the coach talk to you? e.g., 'Direct, no sugarcoating. Focus on numbers and tradeoffs.'"
                className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 resize-none focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>

            <button
              onClick={handleSaveProfile}
              disabled={profileSaving}
              className="px-5 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              {profileSaving
                ? "Saving..."
                : profileSaved
                  ? "Saved"
                  : "Save Profile"}
            </button>
          </div>
        </Section>

        {/* ── Life Segments Section ── */}
        <Section
          title="Life Segments"
          description="The categories that define your life plan. Reorder with arrows, add new ones, or remove unused segments."
        >
          {/* Segment List */}
          {segments.length > 0 ? (
            <div className="space-y-2 mb-5">
              {segments.map((seg, index) => (
                <div
                  key={seg.id}
                  className="flex items-center gap-3 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3"
                >
                  {/* Sort arrows */}
                  <div className="flex flex-col gap-0.5">
                    <button
                      onClick={() => moveSegment(index, "up")}
                      disabled={index === 0}
                      className="text-[#ededed]/30 hover:text-[#ededed]/70 disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs leading-none"
                      title="Move up"
                    >
                      &#9650;
                    </button>
                    <button
                      onClick={() => moveSegment(index, "down")}
                      disabled={index === segments.length - 1}
                      className="text-[#ededed]/30 hover:text-[#ededed]/70 disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs leading-none"
                      title="Move down"
                    >
                      &#9660;
                    </button>
                  </div>

                  {/* Icon + Name */}
                  <span className="text-lg">{seg.icon}</span>
                  <span className="text-sm font-medium text-[#ededed] flex-1">
                    {seg.name}
                  </span>

                  {/* Metric count */}
                  <span className="text-xs text-[#ededed]/40">
                    {seg._count.metrics} metric
                    {seg._count.metrics !== 1 ? "s" : ""}
                  </span>

                  {/* Delete */}
                  <button
                    onClick={() => setDeleteSegTarget(seg)}
                    className="w-7 h-7 rounded-lg text-[#ededed]/30 hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors"
                    title="Delete segment"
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
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#ededed]/30 mb-5">
              No segments yet. Add one below.
            </p>
          )}

          {/* Add Segment Form */}
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
                New Segment Name
              </label>
              <input
                type="text"
                value={newSegName}
                onChange={(e) => setNewSegName(e.target.value)}
                placeholder="e.g., Education"
                className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
            <div className="w-20">
              <label className="block text-xs text-[#ededed]/50 uppercase tracking-wider mb-1.5">
                Icon
              </label>
              <input
                type="text"
                value={newSegIcon}
                onChange={(e) => setNewSegIcon(e.target.value)}
                placeholder="📌"
                className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 text-center"
              />
            </div>
            <button
              onClick={handleAddSegment}
              disabled={segmentSaving || !newSegName.trim()}
              className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              {segmentSaving ? "Adding..." : "Add Segment"}
            </button>
          </div>
        </Section>

        {/* ── Metric Definitions Section ── */}
        <Section
          title="Metric Definitions"
          description="Metrics you track in daily check-ins and weekly reviews."
        >
          {/* Metric List */}
          {metrics.length > 0 ? (
            <div className="overflow-x-auto mb-5">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#2a2a2a]">
                    <th className="text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold px-3 py-2">
                      Name
                    </th>
                    <th className="text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold px-3 py-2">
                      Type
                    </th>
                    <th className="text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold px-3 py-2">
                      Unit
                    </th>
                    <th className="text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold px-3 py-2">
                      Direction
                    </th>
                    <th className="text-left text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold px-3 py-2">
                      Segment
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2a2a2a]/50">
                  {metrics.map((m) => (
                    <tr key={m.id} className="hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 text-[#ededed]">{m.name}</td>
                      <td className="px-3 py-2.5">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-[#2a2a2a] text-[#ededed]/60">
                          {m.type}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[#ededed]/60">
                        {m.unit || "--"}
                      </td>
                      <td className="px-3 py-2.5 text-[#ededed]/60 text-xs">
                        {m.direction === "higherBetter"
                          ? "Higher is better"
                          : m.direction === "lowerBetter"
                            ? "Lower is better"
                            : "Neutral"}
                      </td>
                      <td className="px-3 py-2.5 text-[#ededed]/50 text-xs">
                        {segmentName(m.segmentId)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#ededed]/30 mb-5">
              No metrics defined yet.
            </p>
          )}

          {/* Add Metric Form */}
          <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-4 space-y-3">
            <p className="text-xs text-[#ededed]/50 uppercase tracking-wider font-semibold">
              Add New Metric
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#ededed]/40 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={newMetricName}
                  onChange={(e) => setNewMetricName(e.target.value)}
                  placeholder="e.g., Body weight"
                  className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                />
              </div>
              <div>
                <label className="block text-xs text-[#ededed]/40 mb-1">
                  Unit
                </label>
                <input
                  type="text"
                  value={newMetricUnit}
                  onChange={(e) => setNewMetricUnit(e.target.value)}
                  placeholder="e.g., lbs"
                  className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#ededed]/40 mb-1">
                  Type
                </label>
                <select
                  value={newMetricType}
                  onChange={(e) => setNewMetricType(e.target.value)}
                  className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                >
                  <option value="number">Number</option>
                  <option value="boolean">Boolean</option>
                  <option value="scale">Scale</option>
                  <option value="text">Text</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#ededed]/40 mb-1">
                  Direction
                </label>
                <select
                  value={newMetricDirection}
                  onChange={(e) => setNewMetricDirection(e.target.value)}
                  className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                >
                  <option value="neutral">Neutral</option>
                  <option value="higherBetter">Higher is better</option>
                  <option value="lowerBetter">Lower is better</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#ededed]/40 mb-1">
                  Segment
                </label>
                <select
                  value={newMetricSegmentId}
                  onChange={(e) => setNewMetricSegmentId(e.target.value)}
                  className="w-full bg-[#141414] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                >
                  <option value="">No segment</option>
                  {segments.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              onClick={handleAddMetric}
              disabled={metricSaving || !newMetricName.trim()}
              className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              {metricSaving ? "Adding..." : "Add Metric"}
            </button>
          </div>
        </Section>

        {/* ── Horizons Section ── */}
        <Section
          title="Horizons"
          description="LifeOS uses five fixed time horizons for future-back planning. These are locked by design to maintain a consistent strategic framework."
        >
          <div className="space-y-3">
            {HORIZONS.map((h) => (
              <div
                key={h.years}
                className="flex items-start gap-4 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3"
              >
                <div className="w-12 h-12 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-blue-400">
                    {h.years}Y
                  </span>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#ededed]">
                    {h.label}
                  </h4>
                  <p className="text-xs text-[#ededed]/40 mt-0.5">
                    {h.description}
                  </p>
                </div>
                <span className="ml-auto text-[10px] text-[#ededed]/20 uppercase tracking-wider shrink-0 mt-1">
                  Locked
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#ededed]/30 mt-4">
            Horizons cannot be customized. The 20/10/5/3/1 framework is central
            to the future-back planning methodology. Goals cascade from your
            20-year vision down to your 1-year objectives.
          </p>
        </Section>

        {/* ── AI Coach Section ── */}
        <Section
          title="AI Coach"
          description="The AI coach is powered by Anthropic's Claude. It needs an API key to function."
        >
          <div className="bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-blue-400"
                >
                  <path d="M12 2a4 4 0 0 0-4 4c0 2 2 3 2 6h4c0-3 2-4 2-6a4 4 0 0 0-4-4z" />
                  <line x1="10" y1="16" x2="14" y2="16" />
                  <line x1="10" y1="19" x2="14" y2="19" />
                  <line x1="11" y1="22" x2="13" y2="22" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-medium text-[#ededed]">
                  Anthropic API Key
                </p>
                <p className="text-xs text-[#ededed]/40">
                  Required for AI coach functionality
                </p>
              </div>
            </div>

            <div className="bg-[#141414] border border-[#2a2a2a] rounded-lg p-3">
              <p className="text-xs text-[#ededed]/60 leading-relaxed">
                To enable the AI coach, add your Anthropic API key to{" "}
                <code className="bg-[#2a2a2a] px-1.5 py-0.5 rounded text-blue-400 text-[11px]">
                  .env.local
                </code>{" "}
                in the project root:
              </p>
              <pre className="mt-2 bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg p-3 text-xs text-[#ededed]/70 overflow-x-auto">
                ANTHROPIC_API_KEY=sk-ant-...
              </pre>
              <p className="text-xs text-[#ededed]/40 mt-2">
                Get your API key at{" "}
                <a
                  href="https://console.anthropic.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 transition-colors"
                >
                  console.anthropic.com
                </a>
                . Restart the dev server after adding the key.
              </p>
            </div>
          </div>
        </Section>

        {/* ── Data Section ── */}
        <Section
          title="Data"
          description="Export your data as a JSON backup or reset everything to start fresh."
        >
          <div className="space-y-4">
            {/* Export */}
            <div className="flex items-center justify-between bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-medium text-[#ededed]">
                  Export All Data
                </p>
                <p className="text-xs text-[#ededed]/40">
                  Download everything as a JSON file.
                </p>
              </div>
              <button
                onClick={handleExport}
                disabled={exporting}
                className="px-4 py-2 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                {exporting ? "Exporting..." : "Export JSON"}
              </button>
            </div>

            {/* Import (disabled/future) */}
            <div className="flex items-center justify-between bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 opacity-50">
              <div>
                <p className="text-sm font-medium text-[#ededed]">
                  Import Data
                </p>
                <p className="text-xs text-[#ededed]/40">
                  Restore from a JSON export file.
                </p>
              </div>
              <button
                disabled
                className="px-4 py-2 rounded-lg bg-[#2a2a2a] text-[#ededed]/50 text-sm font-medium cursor-not-allowed"
              >
                Coming Soon
              </button>
            </div>

            {/* Reset */}
            <div className="flex items-center justify-between bg-[#0a0a0a] border border-red-500/20 rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-medium text-red-400">
                  Reset All Data
                </p>
                <p className="text-xs text-[#ededed]/40">
                  Delete everything and restore default seed data. This cannot be
                  undone.
                </p>
              </div>
              <button
                onClick={() => setResetConfirm1(true)}
                className="px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm font-medium hover:bg-red-500/20 transition-colors"
              >
                Reset Data
              </button>
            </div>
          </div>
        </Section>
      </div>

      {/* ── Delete Segment Confirmation ── */}
      {deleteSegTarget && (
        <ConfirmModal
          title="Delete Segment"
          message={`Are you sure you want to delete "${deleteSegTarget.icon} ${deleteSegTarget.name}"? Goals, metrics, and actions linked to this segment may be affected.`}
          confirmLabel={segmentDeleting ? "Deleting..." : "Delete"}
          onConfirm={() => handleDeleteSegment(deleteSegTarget.id)}
          onCancel={() => setDeleteSegTarget(null)}
        />
      )}

      {/* ── Reset Confirmation 1 ── */}
      {resetConfirm1 && !resetConfirm2 && (
        <ConfirmModal
          title="Reset All Data?"
          message="This will permanently delete ALL your goals, check-ins, metrics, segments, and risks. Default seed data will be restored. Are you sure?"
          confirmLabel="Yes, Continue"
          onConfirm={() => {
            setResetConfirm1(false);
            setResetConfirm2(true);
          }}
          onCancel={() => setResetConfirm1(false)}
        />
      )}

      {/* ── Reset Confirmation 2 (double confirm) ── */}
      {resetConfirm2 && (
        <ConfirmModal
          title="Are you absolutely sure?"
          message="This is your last chance. All data will be permanently erased and replaced with defaults. This action cannot be undone."
          confirmLabel={resetting ? "Resetting..." : "Reset Everything"}
          onConfirm={handleReset}
          onCancel={() => setResetConfirm2(false)}
        />
      )}

      {/* ── Toast Notification ── */}
      {toast && (
        <div className="fixed bottom-8 right-8 z-50 bg-[#141414] border border-[#2a2a2a] rounded-xl px-5 py-3 shadow-2xl shadow-black/50 animate-in slide-in-from-bottom-4">
          <p className="text-sm text-[#ededed]">{toast}</p>
        </div>
      )}
    </div>
  );
}
