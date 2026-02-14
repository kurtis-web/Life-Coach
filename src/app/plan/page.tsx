"use client";

import { useReducer, useState, useRef, useEffect, useCallback } from "react";
import CascadePanel from "./CascadePanel";
import type { CascadeGoal, CascadeAction } from "./CascadePanel";

// ── Types ──

interface Segment {
  id: string;
  name: string;
  icon: string;
}

interface ProposedUpdates {
  createGoals: Array<Record<string, unknown>>;
  updateGoals: Array<Record<string, unknown>>;
  createMilestones: Array<Record<string, unknown>>;
  createActions: Array<Record<string, unknown>>;
  updateRisks: Array<Record<string, unknown>>;
  createRisks: Array<Record<string, unknown>>;
  notes?: string;
}

interface CoachResponse {
  proposedUpdates: ProposedUpdates;
  coachMessage: string;
}

type ChangeStatus = "pending" | "accepted" | "rejected" | "applying" | "applied" | "error";

interface ProposedChange {
  id: string;
  type: string;
  label: string;
  summary: string;
  data: Record<string, unknown>;
  status: ChangeStatus;
  errorMessage?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "coach";
  content: string;
  proposedChanges?: ProposedChange[];
  timestamp: Date;
}

// ── Wizard State ──

interface WizardState {
  phase: number;
  selectedSegment: { id: string; name: string } | null;
  acceptedGoals: Record<number, CascadeGoal>;
  acceptedActions: CascadeAction[];
}

type WizardAction =
  | { type: "SELECT_SEGMENT"; segment: { id: string; name: string } }
  | { type: "ACCEPT_GOAL"; horizon: number; goal: CascadeGoal }
  | { type: "ACCEPT_ACTION"; action: CascadeAction }
  | { type: "ADVANCE_PHASE" }
  | { type: "RESET" };

function wizardReducer(state: WizardState, action: WizardAction): WizardState {
  switch (action.type) {
    case "SELECT_SEGMENT":
      return { ...state, selectedSegment: action.segment, phase: 1 };
    case "ACCEPT_GOAL":
      return {
        ...state,
        acceptedGoals: {
          ...state.acceptedGoals,
          [action.horizon]: action.goal,
        },
      };
    case "ACCEPT_ACTION":
      return {
        ...state,
        acceptedActions: [...state.acceptedActions, action.action],
      };
    case "ADVANCE_PHASE":
      return { ...state, phase: Math.min(state.phase + 1, 7) };
    case "RESET":
      return {
        phase: 0,
        selectedSegment: null,
        acceptedGoals: {},
        acceptedActions: [],
      };
    default:
      return state;
  }
}

const INITIAL_STATE: WizardState = {
  phase: 0,
  selectedSegment: null,
  acceptedGoals: {},
  acceptedActions: [],
};

// ── Phase labels ──

const PHASE_LABELS = [
  "Segment",
  "20-Year",
  "10-Year",
  "5-Year",
  "3-Year",
  "1-Year",
  "Actions",
  "Summary",
];

const PHASE_TO_HORIZON: Record<number, number> = {
  1: 20,
  2: 10,
  3: 5,
  4: 3,
  5: 1,
};

// ── API helpers ──

const CHANGE_ENDPOINTS: Record<string, { method: string; url: string | ((d: Record<string, unknown>) => string) }> = {
  "Create Goal": { method: "POST", url: "/api/goals" },
  "Create Action": { method: "POST", url: "/api/actions" },
};

async function applyChange(change: ProposedChange): Promise<Record<string, unknown>> {
  const endpoint = CHANGE_ENDPOINTS[change.type];
  if (!endpoint) throw new Error(`Unknown change type: ${change.type}`);

  const url = typeof endpoint.url === "function" ? endpoint.url(change.data) : endpoint.url;

  const res = await fetch(url, {
    method: endpoint.method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change.data),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

function extractProposedChanges(updates: ProposedUpdates): ProposedChange[] {
  const changes: ProposedChange[] = [];
  let idx = 0;

  for (const goal of updates.createGoals ?? []) {
    const g = goal as Record<string, unknown>;
    changes.push({
      id: `change-${idx++}`,
      type: "Create Goal",
      label: "New Goal",
      summary: `${g.title} (${g.horizon}yr)`,
      data: g,
      status: "pending",
    });
  }

  for (const action of updates.createActions ?? []) {
    const a = action as Record<string, unknown>;
    changes.push({
      id: `change-${idx++}`,
      type: "Create Action",
      label: "New Action",
      summary: `${a.title} (${a.cadence ?? "one-time"})`,
      data: a,
      status: "pending",
    });
  }

  return changes;
}

function changeTypeBadge(type: string): string {
  switch (type) {
    case "Create Goal":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "Create Action":
      return "bg-green-500/20 text-green-400 border-green-500/30";
    default:
      return "bg-[#2a2a2a] text-[#ededed]/60 border-[#2a2a2a]";
  }
}

// ── Main Component ──

export default function PlanPage() {
  const [wizard, dispatch] = useReducer(wizardReducer, INITIAL_STATE);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [segmentsLoading, setSegmentsLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hasSentInitial = useRef(false);

  // Load segments
  useEffect(() => {
    fetch("/api/segments")
      .then((r) => r.json())
      .then((data) => setSegments(data))
      .catch(() => {})
      .finally(() => setSegmentsLoading(false));
  }, []);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  // Send initial welcome message
  useEffect(() => {
    if (hasSentInitial.current) return;
    hasSentInitial.current = true;
    sendToCoach("start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Build wizard state payload for API
  const getWizardPayload = useCallback(() => {
    return {
      phase: wizard.phase,
      selectedSegment: wizard.selectedSegment,
      acceptedGoals: Object.fromEntries(
        Object.entries(wizard.acceptedGoals).map(([k, v]) => [
          k,
          { id: v.id, title: v.title },
        ])
      ),
      acceptedActions: wizard.acceptedActions.map((a) => ({
        id: a.id,
        title: a.title,
        cadence: a.cadence,
      })),
    };
  }, [wizard]);

  // Send message to coach
  const sendToCoach = useCallback(
    async (text: string, showAsUser = true) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      if (showAsUser && trimmed !== "start") {
        const userMsg: ChatMessage = {
          id: `user-${Date.now()}`,
          role: "user",
          content: trimmed,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, userMsg]);
      }

      setInput("");
      setLoading(true);

      try {
        const res = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            mode: "future-back",
            wizardState: getWizardPayload(),
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data: CoachResponse = await res.json();
        const proposedChanges = extractProposedChanges(data.proposedUpdates);

        const coachMsg: ChatMessage = {
          id: `coach-${Date.now()}`,
          role: "coach",
          content: data.coachMessage,
          proposedChanges: proposedChanges.length > 0 ? proposedChanges : undefined,
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, coachMsg]);
      } catch (err) {
        const errorMsg: ChatMessage = {
          id: `error-${Date.now()}`,
          role: "coach",
          content: `Something went wrong: ${err instanceof Error ? err.message : "Unknown error"}. Try again.`,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setLoading(false);
      }
    },
    [loading, getWizardPayload]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendToCoach(input);
    }
  };

  // ── Segment selection ──

  const handleSelectSegment = (seg: Segment) => {
    dispatch({ type: "SELECT_SEGMENT", segment: { id: seg.id, name: seg.name } });

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: `I want to plan for: ${seg.name}`,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Send to coach with updated state (phase will be 1 after dispatch)
    setTimeout(() => {
      sendToCoach(`I want to plan my ${seg.name} segment. Let's define the 20-year vision.`, false);
    }, 100);
  };

  // ── Accept / Reject changes ──

  const updateChangeStatus = (
    messageId: string,
    changeId: string,
    status: ChangeStatus,
    errorMessage?: string
  ) => {
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId || !msg.proposedChanges) return msg;
        return {
          ...msg,
          proposedChanges: msg.proposedChanges.map((c) =>
            c.id === changeId ? { ...c, status, errorMessage } : c
          ),
        };
      })
    );
  };

  const handleAccept = async (messageId: string, change: ProposedChange) => {
    updateChangeStatus(messageId, change.id, "applying");

    try {
      const result = await applyChange(change);
      updateChangeStatus(messageId, change.id, "applied");

      const returnedId = (result as Record<string, unknown>).id as string;

      if (change.type === "Create Goal") {
        const horizon = change.data.horizon as number;
        dispatch({
          type: "ACCEPT_GOAL",
          horizon,
          goal: {
            id: returnedId,
            horizon,
            title: change.data.title as string,
            description: change.data.description as string | undefined,
          },
        });
        dispatch({ type: "ADVANCE_PHASE" });

        // Auto-send to coach for next phase
        const nextPhase = wizard.phase + 1;
        if (nextPhase <= 6) {
          setTimeout(() => {
            const nextLabel = nextPhase === 6 ? "actions" : `${PHASE_TO_HORIZON[nextPhase]}-year goal`;
            sendToCoach(`Goal accepted. Let's define the ${nextLabel}.`, false);
          }, 300);
        } else if (nextPhase === 7) {
          setTimeout(() => {
            sendToCoach("All goals and actions are set. Show me the summary.", false);
          }, 300);
        }
      } else if (change.type === "Create Action") {
        dispatch({
          type: "ACCEPT_ACTION",
          action: {
            id: returnedId,
            title: change.data.title as string,
            cadence: (change.data.cadence as string) ?? "one-time",
          },
        });

        // Check if all actions in this message are resolved
        setTimeout(() => {
          setMessages((prev) => {
            const msg = prev.find((m) => m.id === messageId);
            if (!msg?.proposedChanges) return prev;
            const allResolved = msg.proposedChanges.every(
              (c) => c.status === "applied" || c.status === "rejected"
            );
            if (allResolved) {
              dispatch({ type: "ADVANCE_PHASE" });
              setTimeout(() => {
                sendToCoach("Actions set. Show me the summary.", false);
              }, 300);
            }
            return prev;
          });
        }, 100);
      }
    } catch (err) {
      updateChangeStatus(
        messageId,
        change.id,
        "error",
        err instanceof Error ? err.message : "Failed to apply"
      );
    }
  };

  const handleReject = (messageId: string, changeId: string) => {
    updateChangeStatus(messageId, changeId, "rejected");

    // Coach asks for refinement
    setTimeout(() => {
      sendToCoach("I rejected that proposal. Can you refine it?", false);
    }, 200);
  };

  // ── Reset wizard ──

  const handleReset = () => {
    dispatch({ type: "RESET" });
    setMessages([]);
    hasSentInitial.current = false;
    setTimeout(() => {
      hasSentInitial.current = true;
      sendToCoach("start");
    }, 100);
  };

  // ── Build cascade data for the panel ──

  const cascadeGoals: Record<number, CascadeGoal | null> = {
    20: wizard.acceptedGoals[20] ?? null,
    10: wizard.acceptedGoals[10] ?? null,
    5: wizard.acceptedGoals[5] ?? null,
    3: wizard.acceptedGoals[3] ?? null,
    1: wizard.acceptedGoals[1] ?? null,
  };

  // ── Render ──

  return (
    <div className="flex h-[calc(100vh-4rem)] gap-0">
      {/* Left panel: Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header with progress */}
        <div className="shrink-0 pb-4 border-b border-[#2a2a2a] mb-4">
          <h1 className="text-3xl font-bold">Future-Back Planning</h1>
          <p className="text-sm text-[#ededed]/50 mt-1">
            Define your 20-year vision. Decompose it into action.
          </p>

          {/* Progress dots */}
          <div className="flex items-center gap-2 mt-4">
            {PHASE_LABELS.map((label, i) => (
              <div key={label} className="flex items-center gap-2">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-3 h-3 rounded-full transition-all duration-300 ${
                      i < wizard.phase
                        ? "bg-blue-500"
                        : i === wizard.phase
                          ? "bg-blue-500 ring-2 ring-blue-500/30 animate-pulse"
                          : "bg-[#2a2a2a]"
                    }`}
                  />
                  <span
                    className={`text-[9px] mt-1 ${
                      i <= wizard.phase ? "text-[#ededed]/60" : "text-[#ededed]/20"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {i < PHASE_LABELS.length - 1 && (
                  <div
                    className={`w-6 h-px mb-3 ${
                      i < wizard.phase ? "bg-blue-500" : "bg-[#2a2a2a]"
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Segment selector (phase 0) */}
        {wizard.phase === 0 && (
          <div className="shrink-0 mb-4">
            <p className="text-xs text-[#ededed]/50 mb-2 uppercase tracking-wider font-semibold">
              Select a segment
            </p>
            {segmentsLoading ? (
              <div className="flex gap-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-10 w-28 rounded-lg bg-[#141414] animate-pulse"
                  />
                ))}
              </div>
            ) : segments.length === 0 ? (
              <p className="text-sm text-[#ededed]/40">
                No segments found. Create one in Settings first.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {segments.map((seg) => (
                  <button
                    key={seg.id}
                    onClick={() => handleSelectSegment(seg)}
                    className="px-4 py-2 rounded-lg bg-[#141414] border border-[#2a2a2a] text-sm text-[#ededed]/70 hover:text-[#ededed] hover:border-blue-500/30 hover:bg-blue-500/5 transition-colors flex items-center gap-2"
                  >
                    <span>{seg.icon}</span>
                    <span>{seg.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto space-y-4 pb-4 min-h-0">
          {messages.map((msg) => (
            <div key={msg.id}>
              {/* Chat bubble */}
              <div
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-blue-500 text-white rounded-br-md"
                      : "bg-[#141414] border border-[#2a2a2a] text-[#ededed] rounded-bl-md"
                  }`}
                >
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {msg.content}
                  </div>
                  <div
                    className={`text-[10px] mt-1.5 ${
                      msg.role === "user" ? "text-white/50" : "text-[#ededed]/30"
                    }`}
                  >
                    {msg.timestamp.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>

              {/* Proposed changes */}
              {msg.proposedChanges && msg.proposedChanges.length > 0 && (
                <div className="mt-3 ml-0 max-w-[85%]">
                  <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#2a2a2a] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                        <span className="text-xs font-semibold text-[#ededed]/70 uppercase tracking-wider">
                          Proposed Changes
                        </span>
                        <span className="text-xs text-[#ededed]/40">
                          ({msg.proposedChanges.filter((c) => c.status === "pending").length} pending)
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-[#2a2a2a]">
                      {msg.proposedChanges.map((change) => (
                        <div
                          key={change.id}
                          className={`px-4 py-3 transition-colors ${
                            change.status === "applied"
                              ? "bg-green-500/5"
                              : change.status === "rejected"
                                ? "bg-red-500/5 opacity-50"
                                : change.status === "error"
                                  ? "bg-red-500/10"
                                  : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${changeTypeBadge(change.type)}`}
                                >
                                  {change.label}
                                </span>
                                {change.status === "applied" && (
                                  <span className="text-[10px] text-green-400 font-medium">
                                    Saved
                                  </span>
                                )}
                                {change.status === "rejected" && (
                                  <span className="text-[10px] text-red-400 font-medium">
                                    Rejected
                                  </span>
                                )}
                                {change.status === "applying" && (
                                  <span className="text-[10px] text-blue-400 font-medium animate-pulse">
                                    Saving...
                                  </span>
                                )}
                                {change.status === "error" && (
                                  <span className="text-[10px] text-red-400 font-medium">
                                    Error
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[#ededed]/80">
                                {change.summary}
                              </p>
                              {change.status === "error" && change.errorMessage && (
                                <p className="text-xs text-red-400/70 mt-1">
                                  {change.errorMessage}
                                </p>
                              )}
                            </div>

                            {/* Action buttons */}
                            {change.status === "pending" && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() => handleAccept(msg.id, change)}
                                  className="w-8 h-8 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20 flex items-center justify-center transition-colors"
                                  title="Accept"
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => handleReject(msg.id, change.id)}
                                  className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 flex items-center justify-center transition-colors"
                                  title="Reject"
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                  </svg>
                                </button>
                              </div>
                            )}

                            {change.status === "error" && (
                              <button
                                onClick={() => handleAccept(msg.id, change)}
                                className="text-[10px] font-medium px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors shrink-0"
                              >
                                Retry
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-[#141414] border border-[#2a2a2a] rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-[#ededed]/30 animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-2 h-2 rounded-full bg-[#ededed]/30 animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-2 h-2 rounded-full bg-[#ededed]/30 animate-bounce" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Summary phase: plan another button */}
        {wizard.phase === 7 && (
          <div className="shrink-0 pb-3">
            <button
              onClick={handleReset}
              className="w-full py-3 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors"
            >
              Plan Another Segment
            </button>
          </div>
        )}

        {/* Input area */}
        {wizard.phase > 0 && wizard.phase < 7 && (
          <div className="shrink-0 border-t border-[#2a2a2a] pt-4 pb-2">
            <div className="flex items-end gap-3">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  wizard.phase === 1
                    ? "Describe your 20-year vision..."
                    : wizard.phase >= 2 && wizard.phase <= 5
                      ? `Describe your ${PHASE_TO_HORIZON[wizard.phase]}-year goal...`
                      : wizard.phase === 6
                        ? "Describe additional actions or say 'done'..."
                        : "Type your message..."
                }
                rows={1}
                disabled={loading}
                className="flex-1 bg-[#141414] border border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-[#ededed] placeholder-[#ededed]/30 resize-none focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-colors disabled:opacity-50"
              />
              <button
                onClick={() => sendToCoach(input)}
                disabled={loading || input.trim().length === 0}
                className="h-[46px] px-5 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-2 shrink-0"
              >
                Send
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
            <p className="text-[10px] text-[#ededed]/20 mt-2 text-center">
              Accept or reject each proposed change to advance the wizard.
            </p>
          </div>
        )}
      </div>

      {/* Right panel: Cascade */}
      <div className="w-80 shrink-0 border-l border-[#2a2a2a] bg-[#0d0d0d]">
        <CascadePanel
          goals={cascadeGoals}
          actions={wizard.acceptedActions}
          currentPhase={wizard.phase}
          segmentName={wizard.selectedSegment?.name ?? null}
        />
      </div>
    </div>
  );
}
