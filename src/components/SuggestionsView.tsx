import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Lightbulb,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  BriefAnalysisResult,
  ResolutionRecord,
  SmartSuggestion,
} from '../types/brief';

interface SuggestionsViewProps {
  result: BriefAnalysisResult;
  sourceText: string;
  suggestions: SmartSuggestion[];
  resolutionRecords: ResolutionRecord[];
  onUpdateSuggestions: (next: SmartSuggestion[]) => void;
  onAcceptSuggestion: (
    suggestion: SmartSuggestion,
    saveAsConfirmed: boolean
  ) => void;
  onOpenBriefEditor: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function SuggestionsView({
  result,
  sourceText,
  suggestions,
  resolutionRecords,
  onUpdateSuggestions,
  onAcceptSuggestion,
  onOpenBriefEditor,
  onNotify,
}: SuggestionsViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDetail, setEditDetail] = useState('');
  const [editBriefLine, setEditBriefLine] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'accepted' | 'rejected'>('all');
  const [confirmedCheckById, setConfirmedCheckById] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const pendingCount = suggestions.filter((s) => s.status === 'pending').length;
  const acceptedCount = suggestions.filter((s) => s.status === 'accepted').length;
  const rejectedCount = suggestions.filter((s) => s.status === 'rejected').length;
  const canGenerate = result.missing.length > 0 || result.unclear.length > 0;

  const visibleSuggestions =
    filter === 'all' ? suggestions : suggestions.filter((s) => s.status === filter);

  async function generateSuggestions() {
    if (loading || !canGenerate) return;
    setLoading(true);
    setError(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch('/api/suggestions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          sourceText,
          confirmed: result.confirmed,
          unclear: result.unclear,
          missing: result.missing,
        }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as {
        suggestions?: SmartSuggestion[];
        error?: string;
      } | null;

      if (!res.ok || !data?.suggestions?.length) {
        throw new Error(data?.error || 'Could not generate smart suggestions right now.');
      }

      // Preserve previously decided suggestions and avoid duplicating identical target pending cards.
      const decided = suggestions.filter((s) => s.status !== 'pending');
      const existingPendingTargets = new Set(
        suggestions
          .filter((s) => s.status === 'pending')
          .map((s) => `${s.targetCategory}:${s.targetTitle.toLowerCase().trim()}`)
      );
      const fresh = data.suggestions.filter(
        (s) => !existingPendingTargets.has(`${s.targetCategory}:${s.targetTitle.toLowerCase().trim()}`)
      );
      const nextList = [
        ...suggestions.filter((s) => s.status === 'pending'),
        ...fresh,
        ...decided,
      ];
      onUpdateSuggestions(nextList);
      onNotify(
        fresh.length > 0
          ? `Generated ${fresh.length} AI smart ${fresh.length === 1 ? 'suggestion' : 'suggestions'}.`
          : 'All current gaps already have active suggestions.',
        'success'
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Suggestion generation timed out. Please try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reach AI suggestion service.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  }

  function selectOption(sug: SmartSuggestion, optionIndex: number) {
    const opt = sug.options[optionIndex];
    if (!opt) return;
    onUpdateSuggestions(
      suggestions.map((s) =>
        s.id === sug.id
          ? {
              ...s,
              selectedOptionIndex: optionIndex,
              editedDetail: opt.detail,
              editedBriefLine: opt.briefLine,
            }
          : s
      )
    );
  }

  function startEdit(sug: SmartSuggestion) {
    setEditingId(sug.id);
    setEditTitle(sug.editedTitle);
    setEditDetail(sug.editedDetail);
    setEditBriefLine(sug.editedBriefLine);
  }

  function saveEdit(id: string) {
    if (!editTitle.trim()) {
      onNotify('Please enter a suggestion title before saving.', 'error');
      return;
    }
    onUpdateSuggestions(
      suggestions.map((s) =>
        s.id === id
          ? {
              ...s,
              editedTitle: editTitle.trim(),
              editedDetail: editDetail.trim() || s.editedDetail,
              editedBriefLine: editBriefLine.trim() || `${editTitle.trim()}: ${editDetail.trim()}`,
            }
          : s
      )
    );
    setEditingId(null);
    onNotify('Suggestion updated.', 'success');
  }

  function handleReject(id: string) {
    onUpdateSuggestions(
      suggestions.map((s) =>
        s.id === id
          ? { ...s, status: 'rejected', decidedAt: new Date().toISOString() }
          : s
      )
    );
    onNotify('Suggestion rejected and kept in history.', 'success');
  }

  function handleReopen(id: string) {
    onUpdateSuggestions(
      suggestions.map((s) =>
        s.id === id ? { ...s, status: 'pending', decidedAt: undefined } : s
      )
    );
    onNotify('Suggestion moved back to pending.', 'success');
  }

  const appliedResolutions = resolutionRecords.filter((r) => r.state === 'applied');

  return (
    <div className="space-y-8 animate-view-in">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Feature 1 · AI Smart Suggestions
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            Smart Suggestions
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            AI analyzes your confirmed, unclear, and missing requirements to propose multiple practical solutions. Accepting updates your Project Brief and preserves honest resolution history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={loading || !canGenerate}
            onClick={() => void generateSuggestions()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-cyan-500 disabled:opacity-50 cursor-pointer min-h-[42px]"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Analyzing Gaps...
              </>
            ) : (
              <>
                {suggestions.length > 0 ? (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {suggestions.length > 0 ? 'Refresh AI Suggestions' : 'Generate AI Suggestions'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenBriefEditor}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer min-h-[42px]"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Brief Editor
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-700/70 dark-card p-4">
          <p className="text-xs text-slate-400">Open Gaps</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            {result.missing.length + result.unclear.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {result.missing.length} missing · {result.unclear.length} unclear
          </p>
        </div>
        <div className="rounded-2xl border border-violet-500/30 dark-card p-4">
          <p className="text-xs text-violet-300">Pending Review</p>
          <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 dark-card p-4">
          <p className="text-xs text-emerald-300">Accepted</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {acceptedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-700/70 dark-card p-4">
          <p className="text-xs text-slate-400">Rejected</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-300 tabular-nums">
            {rejectedCount}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void generateSuggestions()}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter Bar */}
      {suggestions.length > 0 && (
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
          {(
            [
              { id: 'all', label: `All (${suggestions.length})` },
              { id: 'pending', label: `Pending (${pendingCount})` },
              { id: 'accepted', label: `Accepted (${acceptedCount})` },
              { id: 'rejected', label: `Rejected (${rejectedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                filter === tab.id
                  ? 'bg-slate-800 text-white ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && suggestions.length === 0 && (
        <div className="rounded-2xl border border-slate-700/70 dark-card p-8 text-center">
          <Lightbulb className="mx-auto h-9 w-9 text-violet-400" aria-hidden="true" />
          <h2 className="font-display mt-3 text-lg font-bold text-white">
            {canGenerate
              ? 'Ready to generate AI solution options'
              : 'No unclear or missing requirements left!'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
            {canGenerate
              ? 'Click "Generate AI Suggestions" to get tailored solutions with rationale for each gap in this project.'
              : 'All requirements are currently confirmed. You can review your Project Brief or generate tasks.'}
          </p>
        </div>
      )}

      {/* Suggestion Cards */}
      <div className="space-y-5">
        {visibleSuggestions.map((sug) => {
          const isEditing = editingId === sug.id;
          const isConfirmedChecked = Boolean(confirmedCheckById[sug.id]);

          return (
            <article
              key={sug.id}
              className={`rounded-2xl border dark-card p-6 space-y-5 ${
                sug.status === 'accepted'
                  ? 'border-emerald-500/35'
                  : sug.status === 'rejected'
                    ? 'border-slate-700/50 opacity-80'
                    : 'border-violet-500/30'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                    <span
                      className={
                        sug.targetCategory === 'missing'
                          ? 'text-rose-300'
                          : sug.targetCategory === 'unclear'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                      }
                    >
                      {sug.targetCategory} gap
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400 normal-case font-medium">
                      {sug.targetTitle}
                    </span>
                  </div>
                  <h2 className="font-display mt-1 text-lg font-bold text-white">
                    {sug.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                    <strong className="text-slate-100">Why it matters: </strong>
                    {sug.rationale}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold shrink-0 ${
                    sug.status === 'accepted'
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : sug.status === 'rejected'
                        ? 'border-slate-600 bg-slate-800 text-slate-400'
                        : 'border-violet-500/35 bg-violet-500/15 text-violet-200'
                  }`}
                >
                  {sug.status === 'accepted' && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  {sug.status === 'rejected' && <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                  {sug.status === 'pending' && <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
                  {sug.status === 'accepted' ? 'Accepted' : sug.status === 'rejected' ? 'Rejected' : 'Pending'}
                </span>
              </div>

              {/* Multiple Possible Solution Options */}
              {sug.status === 'pending' && !isEditing && (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-300">
                    Choose a possible solution option:
                  </p>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {sug.options.map((opt, idx) => {
                      const selected = sug.selectedOptionIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => selectOption(sug, idx)}
                          className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                            selected
                              ? 'border-cyan-400/60 bg-cyan-500/10 ring-1 ring-cyan-400/30'
                              : 'border-slate-700/80 bg-slate-950/50 hover:border-slate-600'
                          }`}
                        >
                          <p className="font-display text-sm font-bold text-white">
                            {opt.label}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-300">
                            {opt.detail}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Edit Form */}
              {isEditing ? (
                <div className="space-y-3 rounded-xl border border-slate-700 bg-[#080F20] p-4">
                  <div>
                    <label htmlFor={`sug-title-${sug.id}`} className="block text-xs font-semibold text-slate-300">
                      Updated requirement title
                    </label>
                    <input
                      id={`sug-title-${sug.id}`}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor={`sug-detail-${sug.id}`} className="block text-xs font-semibold text-slate-300">
                      Explanation / decision note
                    </label>
                    <textarea
                      id={`sug-detail-${sug.id}`}
                      rows={2}
                      value={editDetail}
                      onChange={(e) => setEditDetail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor={`sug-brief-${sug.id}`} className="block text-xs font-semibold text-slate-300">
                      Line to add into Project Brief
                    </label>
                    <input
                      id={`sug-brief-${sug.id}`}
                      type="text"
                      value={editBriefLine}
                      onChange={(e) => setEditBriefLine(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => saveEdit(sug.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-[#080F20] px-4 py-3 text-xs text-slate-300">
                  <span className="font-semibold text-slate-100">Brief update preview: </span>
                  {sug.editedBriefLine}
                </div>
              )}

              {/* Actions */}
              {sug.status === 'pending' && !isEditing && (
                <div className="space-y-3 border-t border-slate-800/80 pt-4">
                  <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isConfirmedChecked}
                      onChange={(e) =>
                        setConfirmedCheckById((prev) => ({
                          ...prev,
                          [sug.id]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 accent-emerald-500 shrink-0"
                    />
                    <span>
                      Client has explicitly approved this decision (leave unchecked to save honestly as awaiting client confirmation).
                    </span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onAcceptSuggestion(sug, isConfirmedChecked)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white hover:from-emerald-500 hover:to-teal-500 cursor-pointer min-h-[38px]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Accept &amp; Update Brief
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(sug)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer min-h-[38px]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReject(sug.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer min-h-[38px]"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {sug.status !== 'pending' && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
                  <span>
                    {sug.decidedAt
                      ? `Updated ${new Date(sug.decidedAt).toLocaleString()}`
                      : 'Decision saved'}
                  </span>
                  {sug.status === 'rejected' && (
                    <button
                      type="button"
                      onClick={() => handleReopen(sug.id)}
                      className="font-semibold text-violet-300 hover:text-white cursor-pointer"
                    >
                      Reopen Suggestion
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Combined Resolution History */}
      {appliedResolutions.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-white">
            Resolution History ({appliedResolutions.length})
          </h2>
          <div className="space-y-2.5">
            {appliedResolutions.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white">
                    {rec.updatedTitle}
                  </p>
                  <p className="mt-0.5 text-slate-400">
                    From &ldquo;{rec.originalMissingItem.title}&rdquo; &middot;{' '}
                    {rec.appliedStatus === 'confirmed' ? 'Confirmed' : 'Awaiting confirmation'} &middot;{' '}
                    {new Date(rec.resolvedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-cyan-300 shrink-0">
                  Synced to brief
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
