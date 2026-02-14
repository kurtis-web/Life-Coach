"use client";

// ── Types ──

export interface CascadeGoal {
  id: string;
  horizon: number;
  title: string;
  description?: string;
}

export interface CascadeAction {
  id: string;
  title: string;
  cadence: string;
}

interface CascadePanelProps {
  goals: Record<number, CascadeGoal | null>; // keyed by horizon: 20, 10, 5, 3, 1
  actions: CascadeAction[];
  currentPhase: number; // 0-7
  segmentName: string | null;
}

// ── Constants ──

const HORIZONS = [20, 10, 5, 3, 1] as const;

const HORIZON_LABELS: Record<number, string> = {
  20: "20-Year Vision",
  10: "10-Year Checkpoint",
  5: "5-Year Plan",
  3: "3-Year Milestone",
  1: "1-Year Objective",
};

// Map wizard phase to which horizon is "active"
const PHASE_TO_HORIZON: Record<number, number | null> = {
  0: null, // segment selection
  1: 20,   // define 20yr
  2: 10,   // decompose 10yr
  3: 5,    // decompose 5yr
  4: 3,    // decompose 3yr
  5: 1,    // decompose 1yr
  6: null, // actions phase
  7: null, // summary
};

const CADENCE_COLORS: Record<string, string> = {
  daily: "bg-green-500",
  weekly: "bg-blue-500",
  monthly: "bg-purple-500",
  "one-time": "bg-orange-500",
  custom: "bg-yellow-500",
};

// ── Component ──

export default function CascadePanel({
  goals,
  actions,
  currentPhase,
  segmentName,
}: CascadePanelProps) {
  const activeHorizon = PHASE_TO_HORIZON[currentPhase] ?? null;
  const isActionPhase = currentPhase === 6;
  const isSummary = currentPhase === 7;

  // Group actions by cadence
  const actionsByCadence: Record<string, CascadeAction[]> = {};
  for (const a of actions) {
    const key = a.cadence || "one-time";
    if (!actionsByCadence[key]) actionsByCadence[key] = [];
    actionsByCadence[key].push(a);
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="shrink-0 px-5 py-4 border-b border-[#2a2a2a]">
        <h2 className="text-sm font-semibold text-[#ededed]/70 uppercase tracking-wider">
          Goal Cascade
        </h2>
        {segmentName && (
          <p className="text-xs text-blue-400 mt-1">{segmentName}</p>
        )}
      </div>

      {/* Timeline */}
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-5 top-3 bottom-3 w-px bg-[#2a2a2a]" />

          {/* Horizon nodes */}
          {HORIZONS.map((horizon, idx) => {
            const goal = goals[horizon];
            const isFilled = goal !== null && goal !== undefined;
            const isActive = activeHorizon === horizon;
            const prevHorizon = idx > 0 ? HORIZONS[idx - 1] : null;
            const prevFilled = prevHorizon ? goals[prevHorizon] != null : false;
            const bothConnected = isFilled && prevFilled;

            return (
              <div key={horizon} className="relative pl-12 pb-8 last:pb-0">
                {/* Connection line overlay (solid blue when both ends filled) */}
                {idx > 0 && bothConnected && (
                  <div className="absolute left-5 -top-5 w-px h-5 bg-blue-500" />
                )}

                {/* Node circle */}
                <div
                  className={`absolute left-3 top-1 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                    isFilled
                      ? "border-blue-500 bg-blue-500/20"
                      : isActive
                        ? "border-blue-500 bg-transparent animate-pulse"
                        : "border-[#2a2a2a] bg-transparent"
                  }`}
                >
                  {isFilled && (
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                  )}
                </div>

                {/* Card */}
                <div
                  className={`rounded-lg border p-3 transition-all duration-300 ${
                    isFilled
                      ? "border-blue-500/30 bg-blue-500/5"
                      : isActive
                        ? "border-blue-500/30 bg-[#141414] ring-1 ring-blue-500/20"
                        : "border-[#2a2a2a] bg-[#141414] border-dashed"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-semibold text-[#ededed]/40 uppercase tracking-wider">
                      {HORIZON_LABELS[horizon]}
                    </span>
                    {isActive && !isFilled && (
                      <span className="text-[10px] text-blue-400 animate-pulse">
                        current
                      </span>
                    )}
                  </div>

                  {isFilled ? (
                    <>
                      <p className="text-sm font-medium text-[#ededed]">
                        {goal.title}
                      </p>
                      {goal.description && (
                        <p className="text-xs text-[#ededed]/50 mt-1 line-clamp-2">
                          {goal.description}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-[#ededed]/20 italic">
                      {isActive ? "Awaiting your input..." : "Not yet defined"}
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {/* Actions section */}
          <div className="relative pl-12 pt-2">
            {/* Connection to 1yr */}
            {goals[1] != null && actions.length > 0 && (
              <div className="absolute left-5 -top-3 w-px h-5 bg-blue-500" />
            )}

            {/* Actions node */}
            <div
              className={`absolute left-3 top-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                actions.length > 0
                  ? "border-green-500 bg-green-500/20"
                  : isActionPhase
                    ? "border-green-500 bg-transparent animate-pulse"
                    : "border-[#2a2a2a] bg-transparent"
              }`}
            >
              {actions.length > 0 && (
                <div className="w-2 h-2 rounded-full bg-green-500" />
              )}
            </div>

            {/* Actions card */}
            <div
              className={`rounded-lg border p-3 transition-all duration-300 ${
                actions.length > 0
                  ? "border-green-500/30 bg-green-500/5"
                  : isActionPhase
                    ? "border-green-500/30 bg-[#141414] ring-1 ring-green-500/20"
                    : "border-[#2a2a2a] bg-[#141414] border-dashed"
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-semibold text-[#ededed]/40 uppercase tracking-wider">
                  Actions
                </span>
                {isActionPhase && actions.length === 0 && (
                  <span className="text-[10px] text-green-400 animate-pulse">
                    current
                  </span>
                )}
              </div>

              {actions.length > 0 ? (
                <div className="space-y-2">
                  {Object.entries(actionsByCadence).map(([cadence, items]) => (
                    <div key={cadence}>
                      <div className="flex items-center gap-1.5 mb-1">
                        <div
                          className={`w-2 h-2 rounded-full ${CADENCE_COLORS[cadence] ?? "bg-gray-500"}`}
                        />
                        <span className="text-[10px] font-medium text-[#ededed]/50 capitalize">
                          {cadence}
                        </span>
                      </div>
                      {items.map((action) => (
                        <p
                          key={action.id}
                          className="text-xs text-[#ededed]/70 pl-3.5 py-0.5"
                        >
                          {action.title}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#ededed]/20 italic">
                  {isActionPhase
                    ? "Awaiting your input..."
                    : "Not yet defined"}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Summary footer */}
      {isSummary && (
        <div className="shrink-0 px-5 py-3 border-t border-[#2a2a2a]">
          <div className="flex items-center gap-3 text-xs text-[#ededed]/50">
            <span>
              {Object.values(goals).filter(Boolean).length}/5 goals
            </span>
            <span className="text-[#2a2a2a]">|</span>
            <span>{actions.length} actions</span>
          </div>
        </div>
      )}
    </div>
  );
}
