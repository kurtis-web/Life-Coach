"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

// ── Types ──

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

interface CheckIn {
  id: string;
  type: string;
  date: string;
}

// ── Constants ──

const TOTAL_STEPS = 5;
const STEP_LABELS = ["Metrics", "Mood", "Reflections", "Notes", "Review"];

const MOOD_EMOJIS: Record<number, string> = {
  1: "\uD83D\uDE29",
  2: "\uD83D\uDE1E",
  3: "\uD83D\uDE14",
  4: "\uD83D\uDE15",
  5: "\uD83D\uDE10",
  6: "\uD83D\uDE42",
  7: "\uD83D\uDE0A",
  8: "\uD83D\uDE04",
  9: "\uD83D\uDE01",
  10: "\uD83E\uDD29",
};

const MOTIVATIONAL_MESSAGES = [
  "Great job showing up today! Consistency compounds.",
  "Another day tracked, another step forward.",
  "You're building a powerful self-awareness habit.",
  "The best investment is in yourself. Well done.",
  "Small daily improvements lead to stunning results.",
];

// ── Helpers ──

function todayISO(): string {
  const d = new Date();
  return d.toISOString().split("T")[0];
}

function formatDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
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

// ── Components ──

function ProgressBar({ step }: { step: number }) {
  const pct = ((step + 1) / TOTAL_STEPS) * 100;
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-2">
        {STEP_LABELS.map((label, i) => (
          <span
            key={label}
            className={`text-xs font-medium transition-colors ${
              i === step
                ? "text-blue-400"
                : i < step
                  ? "text-[#ededed]/50"
                  : "text-[#ededed]/25"
            }`}
          >
            {label}
          </span>
        ))}
      </div>
      <div className="w-full bg-[#2a2a2a] rounded-full h-2">
        <div
          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function MetricInput({
  metric,
  value,
  onChange,
}: {
  metric: MetricDefinition;
  value: number | boolean | string | undefined;
  onChange: (val: number | boolean | string) => void;
}) {
  switch (metric.type) {
    case "number":
      return (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-[#ededed]">
              {metric.name}
            </label>
            {metric.unit && (
              <span className="text-xs text-[#ededed]/40">{metric.unit}</span>
            )}
          </div>
          <input
            type="number"
            inputMode="decimal"
            value={value !== undefined ? String(value) : ""}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") return;
              onChange(parseFloat(v));
            }}
            placeholder="0"
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-lg text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      );

    case "scale":
      return (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-medium text-[#ededed]">
              {metric.name}
            </label>
            <span className="text-sm font-bold text-blue-400">
              {value !== undefined ? String(value) : "-"}
              <span className="text-[#ededed]/40 font-normal">/10</span>
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={typeof value === "number" ? value : 5}
            onChange={(e) => onChange(parseInt(e.target.value, 10))}
            className="w-full h-3 rounded-full appearance-none cursor-pointer accent-blue-500 bg-[#2a2a2a]"
          />
          <div className="flex justify-between mt-1">
            <span className="text-[10px] text-[#ededed]/30">1</span>
            <span className="text-[10px] text-[#ededed]/30">10</span>
          </div>
        </div>
      );

    case "boolean":
      return (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-[#ededed]">
              {metric.name}
            </label>
            <button
              type="button"
              onClick={() => onChange(value === true ? false : true)}
              className={`relative w-14 h-8 rounded-full transition-colors ${
                value === true ? "bg-blue-500" : "bg-[#2a2a2a]"
              }`}
            >
              <span
                className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  value === true ? "translate-x-7" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      );

    case "text":
      return (
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
          <label className="block text-sm font-medium text-[#ededed] mb-2">
            {metric.name}
          </label>
          <textarea
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            rows={2}
            placeholder="Enter value..."
            className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors resize-none"
          />
        </div>
      );

    default:
      return null;
  }
}

function SkeletonMetric() {
  return (
    <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4 animate-pulse">
      <div className="h-4 w-28 rounded bg-[#2a2a2a] mb-3" />
      <div className="h-10 w-full rounded bg-[#2a2a2a]" />
    </div>
  );
}

// ── Main Page ──

export default function DailyCheckInPage() {
  const [step, setStep] = useState(0);
  const [metrics, setMetrics] = useState<MetricDefinition[]>([]);
  const [metricValues, setMetricValues] = useState<
    Record<string, number | boolean | string>
  >({});
  const [mood, setMood] = useState<number>(0);
  const [win, setWin] = useState("");
  const [miss, setMiss] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [motivationalMsg] = useState(
    () =>
      MOTIVATIONAL_MESSAGES[
        Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)
      ]
  );

  const today = todayISO();

  // ── Data fetching ──

  useEffect(() => {
    async function fetchData() {
      try {
        const [metricsRes, checkinsRes] = await Promise.all([
          fetch("/api/metrics"),
          fetch("/api/checkins?type=daily&limit=30"),
        ]);

        if (!metricsRes.ok) throw new Error("Failed to load metrics");

        const metricsData: MetricDefinition[] = await metricsRes.json();
        setMetrics(metricsData);

        if (checkinsRes.ok) {
          const checkinsData: CheckIn[] = await checkinsRes.json();
          setStreak(computeStreak(checkinsData));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  // ── Metric value handler ──

  const handleMetricChange = useCallback(
    (metricId: string, value: number | boolean | string) => {
      setMetricValues((prev) => ({ ...prev, [metricId]: value }));
    },
    []
  );

  // ── Navigation ──

  const canGoNext = (): boolean => {
    switch (step) {
      case 0:
        return true; // Metrics are optional
      case 1:
        return mood >= 1;
      case 2:
        return win.trim().length > 0 && miss.trim().length > 0 && nextStep.trim().length > 0;
      case 3:
        return true; // Notes are optional
      default:
        return true;
    }
  };

  const goNext = () => {
    if (step < TOTAL_STEPS - 1 && canGoNext()) {
      setStep(step + 1);
    }
  };

  const goPrev = () => {
    if (step > 0) setStep(step - 1);
  };

  // ── Submit ──

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    const metricsArray: MetricEntry[] = Object.entries(metricValues).map(
      ([metricId, value]) => ({ metricId, value })
    );

    try {
      const res = await fetch("/api/checkins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "daily",
          date: today,
          metrics: metricsArray,
          mood,
          win: win.trim(),
          miss: miss.trim(),
          nextStep: nextStep.trim(),
          notes: notes.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit check-in");
      }

      setSubmitted(true);
      setStreak((prev) => prev + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render: Success state ──

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="bg-[#141414] border border-[#2a2a2a] rounded-2xl p-8 text-center">
          <div className="text-5xl mb-4">{"\u2705"}</div>
          <h1 className="text-2xl font-bold text-[#ededed] mb-2">
            Check-in Complete!
          </h1>
          <p className="text-[#ededed]/60 mb-6">{motivationalMsg}</p>

          {streak > 0 && (
            <div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-full px-5 py-2 mb-6">
              <span className="text-lg">{"\uD83D\uDD25"}</span>
              <span className="text-blue-400 font-bold text-lg">{streak}</span>
              <span className="text-blue-400/70 text-sm">day streak</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 mt-4">
            <Link
              href="/dashboard"
              className="px-5 py-2.5 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Go to Dashboard
            </Link>
            <Link
              href="/review/weekly"
              className="px-5 py-2.5 bg-[#2a2a2a] hover:bg-[#333] text-[#ededed]/80 rounded-lg text-sm font-medium transition-colors"
            >
              Weekly Review
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Error state ──

  if (error && !loading) {
    return (
      <div className="max-w-xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Daily Check-in</h1>
        <p className="text-[#ededed]/50 text-sm mb-6">{formatDate(today)}</p>
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6 text-red-400">
          <p className="font-medium mb-1">Something went wrong</p>
          <p className="text-sm text-red-400/70">{error}</p>
          <button
            onClick={() => {
              setError(null);
              setLoading(true);
              window.location.reload();
            }}
            className="mt-4 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-sm transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // ── Render: Main flow ──

  return (
    <div className="max-w-xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-[#ededed]">Daily Check-in</h1>
        {streak > 0 && (
          <div className="flex items-center gap-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full px-3 py-1">
            <span className="text-sm">{"\uD83D\uDD25"}</span>
            <span className="text-blue-400 font-bold text-sm">{streak}</span>
            <span className="text-blue-400/60 text-xs">days</span>
          </div>
        )}
      </div>
      <p className="text-[#ededed]/50 text-sm mb-6">{formatDate(today)}</p>

      {/* Progress */}
      <ProgressBar step={step} />

      {/* Step Content */}
      <div className="min-h-[320px]">
        {/* Step 0: Metrics */}
        {step === 0 && (
          <div>
            <h2 className="text-lg font-semibold text-[#ededed] mb-1">
              Track Your Metrics
            </h2>
            <p className="text-sm text-[#ededed]/40 mb-4">
              Log today&apos;s numbers. Skip any that don&apos;t apply.
            </p>

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <SkeletonMetric key={i} />
                ))}
              </div>
            ) : metrics.length === 0 ? (
              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-8 text-center">
                <p className="text-[#ededed]/40">No metrics defined yet.</p>
                <p className="text-xs text-[#ededed]/25 mt-1">
                  Add metrics in Settings to track them here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {metrics.map((m) => (
                  <MetricInput
                    key={m.id}
                    metric={m}
                    value={metricValues[m.id]}
                    onChange={(val) => handleMetricChange(m.id, val)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 1: Mood */}
        {step === 1 && (
          <div>
            <h2 className="text-lg font-semibold text-[#ededed] mb-1">
              How are you feeling?
            </h2>
            <p className="text-sm text-[#ededed]/40 mb-6">
              Tap to rate your mood from 1 to 10.
            </p>

            <div className="grid grid-cols-5 gap-3">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setMood(val)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all ${
                    mood === val
                      ? "bg-blue-500/20 border-blue-500 scale-105"
                      : "bg-[#141414] border-[#2a2a2a] hover:border-[#3a3a3a] hover:bg-[#181818]"
                  }`}
                >
                  <span className="text-2xl">{MOOD_EMOJIS[val]}</span>
                  <span
                    className={`text-xs font-medium ${
                      mood === val ? "text-blue-400" : "text-[#ededed]/40"
                    }`}
                  >
                    {val}
                  </span>
                </button>
              ))}
            </div>

            {mood > 0 && (
              <div className="mt-4 text-center">
                <span className="text-4xl">{MOOD_EMOJIS[mood]}</span>
                <p className="text-sm text-[#ededed]/50 mt-1">
                  Mood: {mood}/10
                </p>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Reflections */}
        {step === 2 && (
          <div>
            <h2 className="text-lg font-semibold text-[#ededed] mb-1">
              Quick Reflections
            </h2>
            <p className="text-sm text-[#ededed]/40 mb-4">
              Three quick prompts to close out the day.
            </p>

            <div className="space-y-4">
              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <label className="block text-sm font-medium text-green-400 mb-2">
                  {"\u2728"} One win today:
                </label>
                <input
                  type="text"
                  value={win}
                  onChange={(e) => setWin(e.target.value)}
                  placeholder="What went well?"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-green-500 transition-colors"
                />
              </div>

              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <label className="block text-sm font-medium text-orange-400 mb-2">
                  {"\uD83D\uDCA1"} One miss:
                </label>
                <input
                  type="text"
                  value={miss}
                  onChange={(e) => setMiss(e.target.value)}
                  placeholder="What could have gone better?"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-orange-500 transition-colors"
                />
              </div>

              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <label className="block text-sm font-medium text-blue-400 mb-2">
                  {"\u27A1\uFE0F"} One next step:
                </label>
                <input
                  type="text"
                  value={nextStep}
                  onChange={(e) => setNextStep(e.target.value)}
                  placeholder="What will you do tomorrow?"
                  className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Notes */}
        {step === 3 && (
          <div>
            <h2 className="text-lg font-semibold text-[#ededed] mb-1">
              Additional Notes
            </h2>
            <p className="text-sm text-[#ededed]/40 mb-4">
              Anything else on your mind? This is optional.
            </p>

            <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={5}
                placeholder="Free-form thoughts, observations, context..."
                className="w-full bg-[#0a0a0a] border border-[#2a2a2a] rounded-lg px-4 py-3 text-sm text-[#ededed] focus:outline-none focus:border-blue-500 transition-colors resize-none"
              />
            </div>
          </div>
        )}

        {/* Step 4: Review & Submit */}
        {step === 4 && (
          <div>
            <h2 className="text-lg font-semibold text-[#ededed] mb-1">
              Review &amp; Submit
            </h2>
            <p className="text-sm text-[#ededed]/40 mb-4">
              Double-check everything looks right.
            </p>

            <div className="space-y-3">
              {/* Metrics Summary */}
              {Object.keys(metricValues).length > 0 && (
                <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                  <h3 className="text-xs uppercase tracking-wider text-[#ededed]/40 mb-3">
                    Metrics
                  </h3>
                  <div className="space-y-2">
                    {metrics
                      .filter((m) => metricValues[m.id] !== undefined)
                      .map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between"
                        >
                          <span className="text-sm text-[#ededed]/70">
                            {m.name}
                          </span>
                          <span className="text-sm font-medium text-[#ededed]">
                            {typeof metricValues[m.id] === "boolean"
                              ? metricValues[m.id]
                                ? "Yes"
                                : "No"
                              : String(metricValues[m.id])}
                            {m.unit && m.type === "number" && (
                              <span className="text-[#ededed]/40 ml-1">
                                {m.unit}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Mood Summary */}
              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <h3 className="text-xs uppercase tracking-wider text-[#ededed]/40 mb-2">
                  Mood
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{MOOD_EMOJIS[mood]}</span>
                  <span className="text-lg font-bold text-[#ededed]">
                    {mood}/10
                  </span>
                </div>
              </div>

              {/* Reflections Summary */}
              <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                <h3 className="text-xs uppercase tracking-wider text-[#ededed]/40 mb-3">
                  Reflections
                </h3>
                <div className="space-y-2">
                  <div>
                    <span className="text-xs text-green-400">Win:</span>
                    <p className="text-sm text-[#ededed]/80">{win}</p>
                  </div>
                  <div>
                    <span className="text-xs text-orange-400">Miss:</span>
                    <p className="text-sm text-[#ededed]/80">{miss}</p>
                  </div>
                  <div>
                    <span className="text-xs text-blue-400">Next Step:</span>
                    <p className="text-sm text-[#ededed]/80">{nextStep}</p>
                  </div>
                </div>
              </div>

              {/* Notes Summary */}
              {notes.trim() && (
                <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl p-4">
                  <h3 className="text-xs uppercase tracking-wider text-[#ededed]/40 mb-2">
                    Notes
                  </h3>
                  <p className="text-sm text-[#ededed]/70 whitespace-pre-wrap">
                    {notes}
                  </p>
                </div>
              )}

              {/* Submit Error */}
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm">
                  {error}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between mt-8 pt-4 border-t border-[#2a2a2a]">
        <button
          type="button"
          onClick={goPrev}
          disabled={step === 0}
          className={`px-5 py-3 rounded-lg text-sm font-medium transition-colors ${
            step === 0
              ? "text-[#ededed]/20 cursor-not-allowed"
              : "bg-[#2a2a2a] hover:bg-[#333] text-[#ededed]/80"
          }`}
        >
          Previous
        </button>

        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            onClick={goNext}
            disabled={!canGoNext()}
            className={`px-6 py-3 rounded-lg text-sm font-medium transition-colors ${
              canGoNext()
                ? "bg-blue-500 hover:bg-blue-600 text-white"
                : "bg-blue-500/30 text-blue-300/40 cursor-not-allowed"
            }`}
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-500/50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            {submitting ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit Check-in"
            )}
          </button>
        )}
      </div>
    </div>
  );
}
