"use client";

import { useState, useRef, useEffect, useCallback } from "react";

// ── Types ──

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

// ── Constants ──

const WELCOME_MESSAGE =
  "What's on your mind? I can help with goal planning, risk assessment, weekly priorities, or anything else. Be specific -- I'll be direct.";

const SUGGESTED_PROMPTS = [
  "Help me plan my 20-year vision",
  "Review my risks",
  "What should I focus on this week?",
  "I'm stuck on...",
];

// ── API helpers for applying changes ──

const CHANGE_ENDPOINTS: Record<string, { method: string; url: string | ((data: Record<string, unknown>) => string) }> = {
  "Create Goal": { method: "POST", url: "/api/goals" },
  "Update Goal": { method: "PUT", url: (data) => `/api/goals/${data.id}` },
  "Create Milestone": { method: "POST", url: "/api/milestones" },
  "Create Action": { method: "POST", url: "/api/actions" },
  "Update Risk": { method: "PUT", url: (data) => `/api/risks/${data.id}` },
  "Create Risk": { method: "POST", url: "/api/risks" },
};

async function applyChange(change: ProposedChange): Promise<void> {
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
}

// ── Extract proposed changes from response ──

function extractProposedChanges(updates: ProposedUpdates): ProposedChange[] {
  const changes: ProposedChange[] = [];
  let idx = 0;

  for (const goal of updates.createGoals ?? []) {
    changes.push({
      id: `change-${idx++}`,
      type: "Create Goal",
      label: "New Goal",
      summary: `${(goal as Record<string, unknown>).title} (${(goal as Record<string, unknown>).horizon}yr)`,
      data: goal as Record<string, unknown>,
      status: "pending",
    });
  }

  for (const goal of updates.updateGoals ?? []) {
    const g = goal as Record<string, unknown>;
    changes.push({
      id: `change-${idx++}`,
      type: "Update Goal",
      label: "Update Goal",
      summary: g.title ? `"${g.title}"${g.status ? ` -> ${g.status}` : ""}` : `Goal ${g.id}${g.status ? ` -> ${g.status}` : ""}`,
      data: g,
      status: "pending",
    });
  }

  for (const ms of updates.createMilestones ?? []) {
    changes.push({
      id: `change-${idx++}`,
      type: "Create Milestone",
      label: "New Milestone",
      summary: String((ms as Record<string, unknown>).title ?? "Untitled"),
      data: ms as Record<string, unknown>,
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

  for (const risk of updates.updateRisks ?? []) {
    const r = risk as Record<string, unknown>;
    changes.push({
      id: `change-${idx++}`,
      type: "Update Risk",
      label: "Update Risk",
      summary: r.title ? `"${r.title}"` : `Risk ${r.id}`,
      data: r,
      status: "pending",
    });
  }

  for (const risk of updates.createRisks ?? []) {
    const r = risk as Record<string, unknown>;
    changes.push({
      id: `change-${idx++}`,
      type: "Create Risk",
      label: "New Risk",
      summary: `${r.title} (L=${r.likelihood ?? 3} I=${r.impact ?? 3})`,
      data: r,
      status: "pending",
    });
  }

  return changes;
}

// ── Change type badge colors ──

function changeTypeBadge(type: string): string {
  switch (type) {
    case "Create Goal":
      return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    case "Update Goal":
      return "bg-blue-500/10 text-blue-300 border-blue-500/20";
    case "Create Milestone":
      return "bg-purple-500/20 text-purple-400 border-purple-500/30";
    case "Create Action":
      return "bg-green-500/20 text-green-400 border-green-500/30";
    case "Update Risk":
      return "bg-orange-500/10 text-orange-300 border-orange-500/20";
    case "Create Risk":
      return "bg-orange-500/20 text-orange-400 border-orange-500/30";
    default:
      return "bg-[#2a2a2a] text-[#ededed]/60 border-[#2a2a2a]";
  }
}

// ── Main Component ──

export default function CoachPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "coach",
      content: WELCOME_MESSAGE,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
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

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setLoading(true);

      try {
        const res = await fetch("/api/coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: trimmed }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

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
    [loading]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  // ── Accept / Reject change ──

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
      await applyChange(change);
      updateChangeStatus(messageId, change.id, "applied");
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
  };

  const handleAcceptAll = async (messageId: string, changes: ProposedChange[]) => {
    const pending = changes.filter((c) => c.status === "pending");
    for (const change of pending) {
      await handleAccept(messageId, change);
    }
  };

  const handleRejectAll = (messageId: string, changes: ProposedChange[]) => {
    const pending = changes.filter((c) => c.status === "pending");
    for (const change of pending) {
      handleReject(messageId, change.id);
    }
  };

  // ── Render ──

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="shrink-0 pb-4 border-b border-[#2a2a2a] mb-4">
        <h1 className="text-3xl font-bold">Coach</h1>
        <p className="text-sm text-[#ededed]/50 mt-1">
          Blunt. Direct. Numbers-first.
        </p>
      </div>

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

            {/* Proposed changes panel */}
            {msg.proposedChanges && msg.proposedChanges.length > 0 && (
              <div className="mt-3 ml-0 max-w-[85%]">
                <div className="bg-[#141414] border border-[#2a2a2a] rounded-xl overflow-hidden">
                  {/* Panel header */}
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
                    {msg.proposedChanges.some((c) => c.status === "pending") && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleAcceptAll(msg.id, msg.proposedChanges!)}
                          className="text-[10px] font-medium px-2.5 py-1 rounded-md bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-colors"
                        >
                          Accept All
                        </button>
                        <button
                          onClick={() => handleRejectAll(msg.id, msg.proposedChanges!)}
                          className="text-[10px] font-medium px-2.5 py-1 rounded-md bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                        >
                          Reject All
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Change cards */}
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
                                  Applied
                                </span>
                              )}
                              {change.status === "rejected" && (
                                <span className="text-[10px] text-red-400 font-medium">
                                  Rejected
                                </span>
                              )}
                              {change.status === "applying" && (
                                <span className="text-[10px] text-blue-400 font-medium animate-pulse">
                                  Applying...
                                </span>
                              )}
                              {change.status === "error" && (
                                <span className="text-[10px] text-red-400 font-medium">
                                  Error
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-[#ededed]/80 truncate">
                              {change.summary}
                            </p>
                            {change.status === "error" && change.errorMessage && (
                              <p className="text-xs text-red-400/70 mt-1">
                                {change.errorMessage}
                              </p>
                            )}

                            {/* Data preview */}
                            <details className="mt-2 group">
                              <summary className="text-[10px] text-[#ededed]/30 cursor-pointer hover:text-[#ededed]/50 transition-colors">
                                View details
                              </summary>
                              <pre className="mt-1.5 text-[10px] text-[#ededed]/40 bg-[#0a0a0a] rounded-lg p-2.5 overflow-x-auto max-h-32 overflow-y-auto">
                                {JSON.stringify(change.data, null, 2)}
                              </pre>
                            </details>
                          </div>

                          {/* Action buttons */}
                          {change.status === "pending" && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleAccept(msg.id, change)}
                                className="w-8 h-8 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20 flex items-center justify-center transition-colors"
                                title="Accept change"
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
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleReject(msg.id, change.id)}
                                className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 flex items-center justify-center transition-colors"
                                title="Reject change"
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
                                  <line x1="18" y1="6" x2="6" y2="18" />
                                  <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              </button>
                            </div>
                          )}

                          {/* Retry on error */}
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

      {/* Suggested prompts */}
      {messages.length <= 1 && (
        <div className="shrink-0 flex flex-wrap gap-2 pb-3">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendMessage(prompt)}
              className="text-xs px-3 py-2 rounded-lg bg-[#141414] border border-[#2a2a2a] text-[#ededed]/60 hover:text-[#ededed] hover:border-blue-500/30 hover:bg-blue-500/5 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input area */}
      <div className="shrink-0 border-t border-[#2a2a2a] pt-4 pb-2">
        <div className="flex items-end gap-3">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            rows={1}
            disabled={loading}
            className="flex-1 bg-[#141414] border border-[#2a2a2a] rounded-xl px-4 py-3 text-sm text-[#ededed] placeholder-[#ededed]/30 resize-none focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-colors disabled:opacity-50"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={loading || input.trim().length === 0}
            className="h-[46px] px-5 rounded-xl bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center gap-2 shrink-0"
          >
            Send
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
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <p className="text-[10px] text-[#ededed]/20 mt-2 text-center">
          Coach responses are AI-generated. Review proposed changes before accepting.
        </p>
      </div>
    </div>
  );
}
