import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Loader2,
  Mail,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  BriefAnalysisResult,
  ClientMessageTone,
  ClientMessageType,
  GeneratedMessageRecord,
  ProjectTask,
} from '../types/brief';
import { calculateKanbanMetrics, calculateTaskMetrics } from '../utils/metrics';
import { CopyButton } from './CopyButton';

interface MessageGeneratorViewProps {
  result: BriefAnalysisResult;
  tasks: ProjectTask[];
  messageHistory: GeneratedMessageRecord[];
  onSaveMessage: (entry: GeneratedMessageRecord) => void;
  onDeleteMessage: (id: string) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const MESSAGE_TYPES: Array<{
  id: ClientMessageType;
  label: string;
  desc: string;
  Icon: typeof HelpCircle;
}> = [
  {
    id: 'missing_info',
    label: 'Request Missing Info',
    desc: 'Ask clearly for open missing requirements',
    Icon: HelpCircle,
  },
  {
    id: 'approval',
    label: 'Ask for Approval',
    desc: 'Request sign-off on flagged deliverables',
    Icon: ClipboardCheck,
  },
  {
    id: 'clarify_unclear',
    label: 'Clarify Unclear Items',
    desc: 'Refine vague phrases before quoting',
    Icon: AlertTriangle,
  },
  {
    id: 'progress_update',
    label: 'Progress Update',
    desc: 'Share completed work & next steps',
    Icon: TrendingUp,
  },
];

const TONES: Array<{ id: ClientMessageTone; label: string }> = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'professional', label: 'Professional' },
  { id: 'formal', label: 'Formal' },
];

export function MessageGeneratorView({
  result,
  tasks,
  messageHistory,
  onSaveMessage,
  onDeleteMessage,
  onNotify,
}: MessageGeneratorViewProps) {
  const [messageType, setMessageType] = useState<ClientMessageType>('missing_info');
  const [tone, setTone] = useState<ClientMessageTone>('professional');
  const [customNote, setCustomNote] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const checklistMetrics = calculateTaskMetrics(result.checklist);
  const kanbanMetrics = calculateKanbanMetrics(tasks);
  const pendingApprovalDeliverables = result.checklist.filter((c) => c.needsClientApproval);

  function buildContextSummary(): string {
    return [
      `Project Title: ${result.projectTitle}`,
      `Summary: ${result.summaryNote}`,
      `Missing Requirements (${result.missing.length}): ${result.missing.map((m) => m.title).join('; ') || 'None'}`,
      `Unclear Requirements (${result.unclear.length}): ${result.unclear.map((u) => u.title).join('; ') || 'None'}`,
      `Pending Client Approvals (${pendingApprovalDeliverables.length}): ${pendingApprovalDeliverables.map((d) => d.text).join('; ') || 'None'}`,
      `Deliverables Checklist Progress: ${checklistMetrics.completed}/${checklistMetrics.total} completed (${checklistMetrics.completionPct}%)`,
      tasks.length > 0
        ? `Kanban Tasks: ${kanbanMetrics.completed} completed, ${kanbanMetrics.inProgress} in progress, ${kanbanMetrics.review} in review, ${kanbanMetrics.todo} to do, ${kanbanMetrics.overdue} overdue`
        : 'Kanban Tasks: None created yet',
      `High Priority Questions: ${result.questions.filter((q) => q.priority === 'high').map((q) => q.question).join('; ') || 'None'}`,
    ].join('\n');
  }

  async function generateMessage() {
    if (loading) return;
    setLoading(true);
    setError(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch('/api/messages/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          messageType,
          tone,
          contextSummary: buildContextSummary(),
          customNote: customNote.trim(),
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as {
        subject?: string;
        body?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.body) {
        throw new Error(data?.error || 'Could not generate the client message right now.');
      }

      const nextSubject = data.subject || `${result.projectTitle} — Follow-Up`;
      setSubject(nextSubject);
      setBody(data.body);

      onSaveMessage({
        id: `msg-${Date.now()}`,
        type: messageType,
        tone,
        subject: nextSubject,
        body: data.body,
        createdAt: new Date().toISOString(),
      });
      onNotify('Draft generated and saved to history. Review before sending manually.', 'success');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Message generation timed out. Please retry.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to generate client message.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  }

  function loadFromHistory(entry: GeneratedMessageRecord) {
    setMessageType(entry.type);
    setTone(entry.tone);
    setSubject(entry.subject);
    setBody(entry.body);
    onNotify('Draft loaded into editor.', 'success');
  }

  const fullEmailText = subject.trim() ? `Subject: ${subject.trim()}\n\n${body}` : body;

  return (
    <div className="space-y-8 animate-view-in">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wide text-cyan-400">
          Feature 4 · Smart Client Message Generator
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
          Client Message Generator
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Draft clear, tailored client emails from your live missing items, pending approvals, and project progress. BriefReady never sends messages automatically—edit and copy when you are ready.
        </p>
      </div>

      {/* Controls Card */}
      <div className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-6">
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-300">1. Choose message type</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MESSAGE_TYPES.map((t) => {
              const active = messageType === t.id;
              const Icon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMessageType(t.id)}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/12 text-white ring-1 ring-cyan-400/30'
                      : 'border-slate-700/80 bg-slate-950/45 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-display text-sm font-bold">{t.label}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{t.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-300">2. Choose tone</p>
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
              {TONES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTone(opt.id)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    tone === opt.id
                      ? 'bg-gradient-to-r from-violet-600 to-cyan-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void generateMessage()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-6 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-cyan-500 disabled:opacity-50 cursor-pointer min-h-[42px]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Drafting Message...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Generate Draft
              </>
            )}
          </button>
        </div>

        <div>
          <label htmlFor="msg-custom-note" className="block text-xs font-semibold text-slate-300 mb-1.5">
            3. Optional extra note for this message
          </label>
          <input
            id="msg-custom-note"
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="e.g., Mention we can hop on a 15-minute call Thursday afternoon..."
            className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void generateMessage()}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Editable Output */}
      <div className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-white">
              Editable Message Draft
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {subject.trim() && (
              <CopyButton
                text={subject}
                label="Copy Subject"
                theme="dark"
                onCopied={() => onNotify('Email subject copied.', 'success')}
                onCopyError={() => onNotify('Could not copy subject.', 'error')}
              />
            )}
            <CopyButton
              text={fullEmailText}
              label="Copy Full Message"
              variant="primary"
              theme="dark"
              onCopied={() => onNotify('Client message copied. Paste into email when ready.', 'success')}
              onCopyError={() => onNotify('Could not copy message.', 'error')}
            />
          </div>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-slate-400">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          Manual send only — BriefReady never emails clients automatically.
        </p>

        <div>
          <label htmlFor="msg-subject" className="block text-xs font-semibold text-slate-300 mb-1">
            Subject line
          </label>
          <input
            id="msg-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Your generated subject line will appear here..."
            className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="msg-body" className="block text-xs font-semibold text-slate-300 mb-1">
            Message body
          </label>
          <textarea
            id="msg-body"
            rows={9}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Click 'Generate Draft' above to create a ready-to-edit message based on this project..."
            className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Saved Message History */}
      {messageHistory.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-white">
            Saved Drafts for This Project ({messageHistory.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {messageHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-700/70 dark-card-soft p-4 space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {entry.subject}
                    </p>
                    <button
                      type="button"
                      onClick={() => onDeleteMessage(entry.id)}
                      aria-label={`Delete draft ${entry.subject}`}
                      className="rounded-md p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 capitalize">
                    {entry.type.replace('_', ' ')} · {entry.tone} ·{' '}
                    {new Date(entry.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadFromHistory(entry)}
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-slate-700 cursor-pointer"
                >
                  <Send className="h-3 w-3" aria-hidden="true" />
                  Load into Editor
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
