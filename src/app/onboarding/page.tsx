"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

// ── Types ──

interface Segment {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
}

// ── Constants ──

const TOTAL_STEPS = 6;

const DEFAULT_THREATS = [
  { title: "Too much social media use", description: "Excessive screen time reducing productivity and mental clarity." },
  { title: "Too much alcohol consumption", description: "Drinking patterns that reduce performance and long-term health." },
  { title: "Lack of sleep", description: "Consistently getting less than 7 hours, degrading cognitive performance." },
  { title: "Poor diet", description: "Relying on processed food, insufficient protein, irregular meals." },
  { title: "Bad spending habits", description: "Impulsive purchases, lifestyle creep, no budget adherence." },
];

// ── Progress Dots ──

function ProgressDots({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  return (
    <div className="flex items-center gap-2 justify-center">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`h-2 rounded-full transition-all duration-300 ${
            i === current
              ? "w-8 bg-blue-500"
              : i < current
                ? "w-2 bg-blue-500/50"
                : "w-2 bg-[#2a2a2a]"
          }`}
        />
      ))}
    </div>
  );
}

// ── Step Wrapper ──

function StepWrapper({
  children,
  onPrev,
  onNext,
  nextLabel,
  nextDisabled,
  showPrev,
  saving,
}: {
  children: React.ReactNode;
  onPrev?: () => void;
  onNext: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  showPrev?: boolean;
  saving?: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <div className="w-full max-w-2xl">{children}</div>
      <div className="flex items-center gap-4 mt-10">
        {showPrev && onPrev && (
          <button
            onClick={onPrev}
            className="px-6 py-3 rounded-xl bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] hover:text-[#ededed] transition-colors"
          >
            Previous
          </button>
        )}
        <button
          onClick={onNext}
          disabled={nextDisabled || saving}
          className="px-8 py-3 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors min-w-[140px]"
        >
          {saving ? "Saving..." : nextLabel ?? "Continue"}
        </button>
      </div>
    </div>
  );
}

// ── Main Component ──

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);

  // Step 2: Name
  const [displayName, setDisplayName] = useState("");

  // Step 3: Segments
  const [segments, setSegments] = useState<Segment[]>([]);
  const [segmentChecks, setSegmentChecks] = useState<Record<string, boolean>>(
    {}
  );
  const [customSegName, setCustomSegName] = useState("");
  const [customSegIcon, setCustomSegIcon] = useState("");
  const [addingSegment, setAddingSegment] = useState(false);

  // Step 4: 20-Year Vision
  const [visions, setVisions] = useState<Record<string, string>>({});

  // Step 5: Threats
  const [threats, setThreats] = useState(
    DEFAULT_THREATS.map((t) => ({
      ...t,
      enabled: true,
      likelihood: 3,
      impact: 3,
    }))
  );
  const [customThreatTitle, setCustomThreatTitle] = useState("");

  // Loading / saving
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ── Fetch Segments ──

  const fetchSegments = useCallback(async () => {
    try {
      const res = await fetch("/api/segments");
      if (res.ok) {
        const data = await res.json();
        setSegments(data);
        const checks: Record<string, boolean> = {};
        data.forEach((s: Segment) => {
          checks[s.id] = true;
        });
        setSegmentChecks(checks);
      }
    } catch {
      // Will use empty array
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSegments();
  }, [fetchSegments]);

  // ── Active segments (checked) ──

  const activeSegments = segments.filter((s) => segmentChecks[s.id]);

  // ── Step Handlers ──

  const handleNext = () => setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
  const handlePrev = () => setStep((s) => Math.max(s - 1, 0));

  // Save name (Step 2)
  const saveName = async () => {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: displayName.trim() || null }),
      });
    } catch {
      // Non-critical, continue anyway
    } finally {
      setSaving(false);
      handleNext();
    }
  };

  // Add custom segment (Step 3)
  const addCustomSegment = async () => {
    if (!customSegName.trim()) return;
    setAddingSegment(true);
    try {
      const res = await fetch("/api/segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customSegName.trim(),
          icon: customSegIcon.trim() || "📌",
          sortOrder: segments.length + 1,
        }),
      });
      if (res.ok) {
        const newSeg = await res.json();
        setSegments((prev) => [...prev, newSeg]);
        setSegmentChecks((prev) => ({ ...prev, [newSeg.id]: true }));
        setCustomSegName("");
        setCustomSegIcon("");
      }
    } catch {
      // Ignore
    } finally {
      setAddingSegment(false);
    }
  };

  // Save 20-year visions (Step 4)
  const saveVisions = async () => {
    setSaving(true);
    try {
      const promises = activeSegments
        .filter((s) => visions[s.id]?.trim())
        .map((s) =>
          fetch("/api/goals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              segmentId: s.id,
              horizon: 20,
              title: visions[s.id].trim(),
              type: "qual",
              status: "active",
            }),
          })
        );
      await Promise.all(promises);
    } catch {
      // Non-critical
    } finally {
      setSaving(false);
      handleNext();
    }
  };

  // Save threats (Step 5)
  const saveThreats = async () => {
    setSaving(true);
    try {
      const enabled = threats.filter((t) => t.enabled);
      const promises = enabled.map((t) =>
        fetch("/api/risks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: t.title,
            description: t.description,
            likelihood: t.likelihood,
            impact: t.impact,
            status: "active",
            reviewCadence: "weekly",
          }),
        })
      );
      await Promise.all(promises);
    } catch {
      // Non-critical
    } finally {
      setSaving(false);
      handleNext();
    }
  };

  // Add custom threat
  const addCustomThreat = () => {
    if (!customThreatTitle.trim()) return;
    setThreats((prev) => [
      ...prev,
      {
        title: customThreatTitle.trim(),
        description: "",
        enabled: true,
        likelihood: 3,
        impact: 3,
      },
    ]);
    setCustomThreatTitle("");
  };

  // ── Render ──

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce [animation-delay:-0.3s]" />
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce [animation-delay:-0.15s]" />
          <div className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      {/* Progress */}
      <div className="mb-12">
        <ProgressDots current={step} total={TOTAL_STEPS} />
      </div>

      {/* ── Step 0: Welcome ── */}
      {step === 0 && (
        <StepWrapper onNext={handleNext} nextLabel="Get Started">
          <div className="text-center space-y-6">
            <div className="w-20 h-20 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-8">
              <svg
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-blue-400"
              >
                <path d="M12 2L2 7l10 5 10-5-10-5z" />
                <path d="M2 17l10 5 10-5" />
                <path d="M2 12l10 5 10-5" />
              </svg>
            </div>

            <h1 className="text-4xl font-bold text-[#ededed]">
              Welcome to LifeOS Coach
            </h1>

            <p className="text-lg text-[#ededed]/50 max-w-lg mx-auto leading-relaxed">
              A personal operating system for your life. Set 20-year visions,
              break them into actionable goals, track your progress, identify
              risks, and get AI coaching along the way.
            </p>

            <p className="text-sm text-blue-400 font-medium tracking-wide uppercase">
              Your life, engineered.
            </p>

            <div className="pt-4 space-y-3 text-left max-w-md mx-auto">
              <div className="flex items-start gap-3">
                <span className="text-blue-400 mt-0.5 shrink-0">1.</span>
                <p className="text-sm text-[#ededed]/60">
                  Define the segments of your life that matter most
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-blue-400 mt-0.5 shrink-0">2.</span>
                <p className="text-sm text-[#ededed]/60">
                  Set a 20-year vision, then cascade goals backward to this year
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-blue-400 mt-0.5 shrink-0">3.</span>
                <p className="text-sm text-[#ededed]/60">
                  Track daily check-ins, review weekly, and adjust course with
                  your AI coach
                </p>
              </div>
            </div>
          </div>
        </StepWrapper>
      )}

      {/* ── Step 1: Name ── */}
      {step === 1 && (
        <StepWrapper
          onPrev={handlePrev}
          onNext={saveName}
          showPrev
          saving={saving}
          nextLabel={displayName.trim() ? "Continue" : "Skip"}
        >
          <div className="text-center space-y-8">
            <div>
              <h2 className="text-3xl font-bold text-[#ededed] mb-2">
                What should I call you?
              </h2>
              <p className="text-[#ededed]/40">
                Optional. You can change this later in Settings.
              </p>
            </div>

            <div className="max-w-md mx-auto">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                autoFocus
                className="w-full bg-[#141414] border border-[#2a2a2a] rounded-xl px-5 py-4 text-lg text-center text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
          </div>
        </StepWrapper>
      )}

      {/* ── Step 2: Life Segments ── */}
      {step === 2 && (
        <StepWrapper onPrev={handlePrev} onNext={handleNext} showPrev>
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#ededed] mb-2">
                Your Life Segments
              </h2>
              <p className="text-[#ededed]/40">
                These are the key areas of your life. Uncheck any that
                don&apos;t apply, or add your own.
              </p>
            </div>

            {/* Segment checkboxes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {segments.map((seg) => (
                <label
                  key={seg.id}
                  className={`flex items-center gap-3 bg-[#141414] border rounded-xl px-4 py-3 cursor-pointer transition-colors ${
                    segmentChecks[seg.id]
                      ? "border-blue-500/30 bg-blue-500/5"
                      : "border-[#2a2a2a] opacity-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={segmentChecks[seg.id] ?? false}
                    onChange={(e) =>
                      setSegmentChecks((prev) => ({
                        ...prev,
                        [seg.id]: e.target.checked,
                      }))
                    }
                    className="sr-only"
                  />
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                      segmentChecks[seg.id]
                        ? "bg-blue-500 border-blue-500"
                        : "border-[#2a2a2a]"
                    }`}
                  >
                    {segmentChecks[seg.id] && (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </div>
                  <span className="text-lg">{seg.icon}</span>
                  <span className="text-sm font-medium text-[#ededed]">
                    {seg.name}
                  </span>
                </label>
              ))}
            </div>

            {/* Add custom segment */}
            <div className="bg-[#141414] border border-dashed border-[#2a2a2a] rounded-xl p-4">
              <p className="text-xs text-[#ededed]/40 uppercase tracking-wider font-semibold mb-3">
                Add Custom Segment
              </p>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <input
                    type="text"
                    value={customSegName}
                    onChange={(e) => setCustomSegName(e.target.value)}
                    placeholder="Segment name"
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>
                <div className="w-16">
                  <input
                    type="text"
                    value={customSegIcon}
                    onChange={(e) => setCustomSegIcon(e.target.value)}
                    placeholder="📌"
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 text-center"
                  />
                </div>
                <button
                  onClick={addCustomSegment}
                  disabled={addingSegment || !customSegName.trim()}
                  className="px-4 py-2 rounded-lg bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] disabled:opacity-30 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  {addingSegment ? "Adding..." : "Add"}
                </button>
              </div>
            </div>
          </div>
        </StepWrapper>
      )}

      {/* ── Step 3: 20-Year Vision ── */}
      {step === 3 && (
        <StepWrapper
          onPrev={handlePrev}
          onNext={saveVisions}
          showPrev
          saving={saving}
          nextLabel="Save & Continue"
        >
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#ededed] mb-2">
                20-Year Vision
              </h2>
              <p className="text-[#ededed]/40 max-w-lg mx-auto">
                Start with the end in mind. Where do you want to be in 20 years?
                Write a brief vision for each life segment.
              </p>
            </div>

            <div className="space-y-4">
              {activeSegments.map((seg) => (
                <div
                  key={seg.id}
                  className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-5"
                >
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-lg">{seg.icon}</span>
                    <h3 className="text-sm font-medium text-[#ededed]">
                      {seg.name}
                    </h3>
                  </div>
                  <textarea
                    value={visions[seg.id] ?? ""}
                    onChange={(e) =>
                      setVisions((prev) => ({
                        ...prev,
                        [seg.id]: e.target.value,
                      }))
                    }
                    rows={2}
                    placeholder={`In 20 years, my ${seg.name.toLowerCase()} will be...`}
                    className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm text-[#ededed] placeholder-[#ededed]/20 resize-none focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>
              ))}
            </div>

            <p className="text-xs text-[#ededed]/30 text-center">
              Don&apos;t worry about getting it perfect. You can refine your
              vision anytime on the Timeline page.
            </p>
          </div>
        </StepWrapper>
      )}

      {/* ── Step 4: Biggest Threats ── */}
      {step === 4 && (
        <StepWrapper
          onPrev={handlePrev}
          onNext={saveThreats}
          showPrev
          saving={saving}
          nextLabel="Save & Continue"
        >
          <div className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#ededed] mb-2">
                Biggest Threats
              </h2>
              <p className="text-[#ededed]/40 max-w-lg mx-auto">
                What could derail you? Identify the risks to your plan. Rate
                each by likelihood and impact (1-5).
              </p>
            </div>

            <div className="space-y-3">
              {threats.map((threat, i) => (
                <div
                  key={i}
                  className={`bg-[#141414] border rounded-xl p-4 transition-colors ${
                    threat.enabled
                      ? "border-[#2a2a2a]"
                      : "border-[#2a2a2a] opacity-40"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Enable checkbox */}
                    <button
                      onClick={() =>
                        setThreats((prev) =>
                          prev.map((t, idx) =>
                            idx === i ? { ...t, enabled: !t.enabled } : t
                          )
                        )
                      }
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        threat.enabled
                          ? "bg-blue-500 border-blue-500"
                          : "border-[#2a2a2a]"
                      }`}
                    >
                      {threat.enabled && (
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="white"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>

                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-[#ededed]">
                        {threat.title}
                      </h4>
                      {threat.description && (
                        <p className="text-xs text-[#ededed]/40 mt-0.5">
                          {threat.description}
                        </p>
                      )}

                      {threat.enabled && (
                        <div className="flex items-center gap-6 mt-3">
                          {/* Likelihood slider */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#ededed]/40 uppercase tracking-wider w-16">
                              Likelihood
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={5}
                              value={threat.likelihood}
                              onChange={(e) =>
                                setThreats((prev) =>
                                  prev.map((t, idx) =>
                                    idx === i
                                      ? {
                                          ...t,
                                          likelihood: Number(e.target.value),
                                        }
                                      : t
                                  )
                                )
                              }
                              className="w-24 accent-blue-500"
                            />
                            <span className="text-xs text-[#ededed]/60 w-4 text-center">
                              {threat.likelihood}
                            </span>
                          </div>

                          {/* Impact slider */}
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#ededed]/40 uppercase tracking-wider w-10">
                              Impact
                            </span>
                            <input
                              type="range"
                              min={1}
                              max={5}
                              value={threat.impact}
                              onChange={(e) =>
                                setThreats((prev) =>
                                  prev.map((t, idx) =>
                                    idx === i
                                      ? {
                                          ...t,
                                          impact: Number(e.target.value),
                                        }
                                      : t
                                  )
                                )
                              }
                              className="w-24 accent-blue-500"
                            />
                            <span className="text-xs text-[#ededed]/60 w-4 text-center">
                              {threat.impact}
                            </span>
                          </div>

                          {/* Exposure */}
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              threat.likelihood * threat.impact >= 15
                                ? "bg-red-500/20 text-red-400"
                                : threat.likelihood * threat.impact >= 8
                                  ? "bg-orange-500/20 text-orange-400"
                                  : threat.likelihood * threat.impact >= 4
                                    ? "bg-yellow-500/20 text-yellow-400"
                                    : "bg-green-500/20 text-green-400"
                            }`}
                          >
                            {threat.likelihood * threat.impact}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add custom threat */}
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={customThreatTitle}
                onChange={(e) => setCustomThreatTitle(e.target.value)}
                placeholder="Add a custom threat..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") addCustomThreat();
                }}
                className="flex-1 bg-[#141414] border border-dashed border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-[#ededed] placeholder-[#ededed]/30 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20"
              />
              <button
                onClick={addCustomThreat}
                disabled={!customThreatTitle.trim()}
                className="px-4 py-3 rounded-xl bg-[#2a2a2a] text-[#ededed]/70 text-sm font-medium hover:bg-[#333] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                Add
              </button>
            </div>
          </div>
        </StepWrapper>
      )}

      {/* ── Step 5: Ready ── */}
      {step === 5 && (
        <StepWrapper
          onPrev={handlePrev}
          onNext={() => router.push("/dashboard")}
          nextLabel="Go to Dashboard"
          showPrev
        >
          <div className="text-center space-y-8">
            <div className="w-20 h-20 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto">
              <svg
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-green-400"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>

            <div>
              <h2 className="text-3xl font-bold text-[#ededed] mb-2">
                Your Dashboard is Ready
              </h2>
              <p className="text-[#ededed]/40 max-w-lg mx-auto">
                {displayName
                  ? `Great work, ${displayName}. `
                  : "Great work. "}
                Here is what to do next to get the most out of LifeOS Coach.
              </p>
            </div>

            <div className="text-left max-w-md mx-auto space-y-4">
              <div className="flex items-start gap-4 bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-blue-400">1</span>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#ededed]">
                    Fill in your 10/5/3/1-year goals
                  </h4>
                  <p className="text-xs text-[#ededed]/40 mt-0.5">
                    Go to the Timeline page and cascade your 20-year vision
                    backward into shorter horizons.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-blue-400">2</span>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#ededed]">
                    Do your first Daily Check-in
                  </h4>
                  <p className="text-xs text-[#ededed]/40 mt-0.5">
                    Log your metrics, mood, wins, and misses. Consistency is
                    everything.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-blue-400">3</span>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-[#ededed]">
                    Chat with your Coach
                  </h4>
                  <p className="text-xs text-[#ededed]/40 mt-0.5">
                    Ask for goal planning help, risk assessment, or weekly
                    priorities. Be specific -- the coach will be direct.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#ededed]/20">
              You can always return to Settings to adjust segments, metrics, and
              preferences.
            </p>
          </div>
        </StepWrapper>
      )}
    </div>
  );
}
