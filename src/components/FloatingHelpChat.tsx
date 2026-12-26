import { useState, useRef, useEffect } from 'react';
import {
  ArrowRight,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BriefAnalysisResult,
  ChatMessage,
  ProjectTask,
  ResolutionRecord,
  SmartSuggestion,
} from '../types/brief';
import { calculateKanbanMetrics, calculateProjectHealth } from '../utils/metrics';
import type { AppView } from './Header';

interface FloatingHelpChatProps {
  projectKey: string;
  messages: ChatMessage[];
  onUpdateMessages: (projectKey: string, nextMessages: ChatMessage[]) => void;
  currentPage: AppView;
  analysisResult: BriefAnalysisResult | null;
  sourceText: string;
  resolutionRecords: ResolutionRecord[];
  tasks?: ProjectTask[];
  suggestions?: SmartSuggestion[];
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onNavigateView: (view: AppView) => void;
}

const HELP_CHAT_CLIENT_TIMEOUT_MS = 25000;

const DEFAULT_PROMPTS_NO_PROJECT = [
  'How does BriefReady work?',
  'What is Confirmed vs Unclear vs Missing?',
  'How do I start a new project review?',
];

const DEFAULT_PROMPTS_WITH_PROJECT = [
  'Summarise my missing requirements',
  'How do I resolve the top missing detail?',
  'Help me write a polite email to my client',
  'What should I check before sending a quote?',
];

function buildContextSummary(
  result: BriefAnalysisResult | null,
  sourceText: string,
  resolutionRecords: ResolutionRecord[],
  tasks: ProjectTask[] = [],
  suggestions: SmartSuggestion[] = []
): string {
  if (!result) return '';
  const pendingCount = resolutionRecords.filter((r) => r.state === 'pending').length;
  const resolvedCount = resolutionRecords.filter((r) => r.state === 'applied').length;
  const health = calculateProjectHealth(result, tasks);
  const kanban = calculateKanbanMetrics(tasks);
  const pendingSugCount = suggestions.filter((s) => s.status === 'pending').length;
  return [
    `Project Title: ${result.projectTitle}`,
    `Project Health Score: ${health.score}/100 (${health.status})`,
    `Summary: ${result.summaryNote}`,
    `Counts: ${result.confirmed.length} Confirmed, ${result.unclear.length} Unclear, ${result.missing.length} Missing remaining, ${resolvedCount} resolved, ${pendingCount} pending client confirmation.`,
    `Smart Suggestions Pending: ${pendingSugCount}`,
    tasks.length > 0
      ? `Kanban Tasks: ${kanban.completed}/${kanban.total} completed, ${kanban.inProgress} in progress, ${kanban.review} in review, ${kanban.overdue} overdue.`
      : 'Kanban Tasks: None created yet.',
    `Original Client Message:\n${sourceText.slice(0, 4000)}`,
    `Confirmed Items: ${result.confirmed.map((i) => i.title).join('; ') || 'None'}`,
    `Unclear Items: ${result.unclear.map((i) => i.title).join('; ') || 'None'}`,
    `Missing Items Remaining: ${result.missing.map((i) => i.title).join('; ') || 'None'}`,
    `Brief Overview: ${result.brief.overview}`,
    `Brief Deadlines/Constraints: ${result.brief.constraintsAndDeadlines.join('; ')}`,
    `Top Client Questions: ${result.questions.slice(0, 5).map((q) => `[${q.priority}] ${q.question}`).join('; ')}`,
    resolutionRecords.length > 0
      ? `Resolution History: ${resolutionRecords.map((r) => `${r.originalMissingItem.title} (${r.state}${r.appliedStatus ? ' -> ' + r.appliedStatus : ''})`).join('; ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function FloatingHelpChat({
  projectKey,
  messages,
  onUpdateMessages,
  currentPage,
  analysisResult,
  sourceText,
  resolutionRecords,
  tasks = [],
  suggestions = [],
  isOpen: controlledOpen,
  onOpenChange,
  onNavigateView,
}: FloatingHelpChatProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(isOpen) : next;
    if (controlledOpen === undefined) setInternalOpen(value);
    onOpenChange?.(value);
  };

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const activeProjectKeyRef = useRef<string>(projectKey);
  const didTimeoutRef = useRef(false);

  // Immediately cancel any in-flight help request and reset transient UI state on project switch.
  useEffect(() => {
    activeProjectKeyRef.current = projectKey;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    didTimeoutRef.current = false;
    setLoading(false);
    setError(null);
    setLastFailedPrompt(null);
    setInput('');
  }, [projectKey]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    window.setTimeout(() => inputRef.current?.focus(), 120);
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (controlledOpen === undefined) setInternalOpen(false);
        onOpenChange?.(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, controlledOpen, onOpenChange]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const quickPrompts = analysisResult
    ? DEFAULT_PROMPTS_WITH_PROJECT
    : DEFAULT_PROMPTS_NO_PROJECT;

  async function sendMessage(textOverride?: string, isRetry = false) {
    if (loading) return;
    const text = (textOverride ?? input).trim();
    if (!text) return;

    const requestKey = projectKey;
    const priorMessages = isRetry ? messages : messages;
    const userMsg: ChatMessage = {
      id: `hc-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: text,
    };

    const nextMessages =
      isRetry &&
      priorMessages.length > 0 &&
      priorMessages[priorMessages.length - 1].role === 'user' &&
      priorMessages[priorMessages.length - 1].content === text
        ? priorMessages
        : [...priorMessages, userMsg];

    const historyForApi = (
      isRetry && nextMessages === priorMessages ? priorMessages.slice(0, -1) : priorMessages
    ).map((m) => ({ role: m.role, content: m.content }));

    onUpdateMessages(requestKey, nextMessages);
    if (!isRetry) setInput('');
    setError(null);
    setLastFailedPrompt(null);
    setLoading(true);
    didTimeoutRef.current = false;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      didTimeoutRef.current = true;
      controller.abort();
    }, HELP_CHAT_CLIENT_TIMEOUT_MS);

    try {
      const response = await fetch('/api/help-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          currentPage,
          contextSummary: buildContextSummary(
            analysisResult,
            sourceText,
            resolutionRecords,
            tasks,
            suggestions
          ),
          history: historyForApi,
        }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => null)) as {
        reply?: string;
        action?: ChatMessage['action'];
        error?: string;
      } | null;

      // Strictly discard responses if the user switched projects or started a new one mid-request.
      if (activeProjectKeyRef.current !== requestKey) return;

      if (!response.ok || !data?.reply) {
        throw new Error(data?.error || 'BriefReady AI Help could not respond right now.');
      }

      onUpdateMessages(requestKey, [
        ...nextMessages,
        {
          id: `hc-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: data.reply,
          action: data.action,
        },
      ]);
    } catch (err) {
      if (activeProjectKeyRef.current !== requestKey) return;
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (isAbort && !didTimeoutRef.current) return;
      setLastFailedPrompt(text);
      setError(
        isAbort && didTimeoutRef.current
          ? 'The assistant timed out. Please click Retry to try again.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach BriefReady AI Help. Please try again.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        if (activeProjectKeyRef.current === requestKey) {
          setLoading(false);
        }
      }
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end no-print">
      {/* Compact Rounded Support Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="BriefReady AI Help"
          className="mb-3 flex h-[min(520px,calc(100vh-6rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0D1528] shadow-2xl ring-1 ring-white/[0.06] animate-view-in"
        >
          {/* Chat Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-gradient-to-r from-violet-700/90 via-indigo-700/90 to-blue-700/90 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 shrink-0">
                <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold leading-tight truncate">
                  BriefReady AI Help
                </p>
                <p className="text-[11px] text-violet-100/90 truncate">
                  {analysisResult ? `Context: ${analysisResult.projectTitle}` : 'Project scoping guide'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    abortControllerRef.current?.abort();
                    setLoading(false);
                    onUpdateMessages(projectKey, []);
                    setError(null);
                    setLastFailedPrompt(null);
                  }}
                  aria-label="Clear chat history for this project"
                  title="Clear project chat"
                  className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close BriefReady AI Help"
                className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto space-y-3 bg-[#080F20] p-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
              Hi! I&rsquo;m <strong className="text-white">BriefReady AI Help</strong>. I can explain your results, suggest next steps for missing details, or help draft client messages. Please don&rsquo;t share passwords or sensitive personal details.
            </div>

            {messages.length === 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-semibold text-slate-400">
                  Suggested questions
                </p>
                <div className="flex flex-col gap-1.5">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-left text-xs font-medium text-violet-200 transition-colors hover:border-violet-500/50 hover:bg-violet-500/15 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                      : 'border border-slate-700/80 bg-slate-900 text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
                {msg.action && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateView(msg.action!.targetView);
                      setIsOpen(false);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-violet-500/35 bg-violet-500/15 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25 cursor-pointer"
                  >
                    {msg.action.label}
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" aria-hidden="true" />
                  Thinking...
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                <span className="min-w-0 flex-1">{error}</span>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(lastFailedPrompt, true)}
                    className="rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 border-t border-slate-800 bg-[#0D1528] p-3"
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Ask BriefReady AI Help"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              placeholder="Ask BriefReady AI Help..."
              className="flex-1 rounded-xl border border-slate-700 bg-[#080F20] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none min-h-[38px]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to BriefReady AI Help"
              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Compact Floating Chat Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close BriefReady AI Help' : 'Open BriefReady AI Help'}
        className="flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 text-white shadow-xl shadow-violet-950/60 ring-1 ring-white/20 transition-all duration-150 hover:scale-105 hover:from-violet-500 hover:to-blue-500 active:scale-95 cursor-pointer"
      >
        {isOpen ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-6 w-6" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
