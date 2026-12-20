import { useState, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AnalysisItem,
  BriefAnalysisResult,
  ChatMessage,
  GuidedAnswer,
  GuidedQuestion,
  RemedyResult,
  ResolutionEvaluation,
  ResolutionMethod,
  ResolutionRecord,
} from '../types/brief';
import { CopyButton } from './CopyButton';

export type ResolutionTab = 'guided' | 'remedy' | 'assistant';

interface ResolveViewProps {
  result: BriefAnalysisResult;
  sourceText: string;
  initialSelectedItemId: string | null;
  initialTab?: ResolutionTab | null;
  resolutionRecords: ResolutionRecord[];
  onClearInitialSelection: () => void;
  onApplyResolution: (params: {
    originalItem: AnalysisItem;
    method: ResolutionMethod;
    status: 'confirmed' | 'unclear';
    updatedTitle: string;
    updatedDetail: string;
    briefLine: string;
    userAnswerSummary: string;
  }) => void;
  onSavePending: (params: {
    originalItem: AnalysisItem;
    method: ResolutionMethod;
    note: string;
  }) => void;
  onUndoResolution: (recordId: string) => void;
  onOpenBriefEditor: () => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const ASSISTANT_SUGGESTIONS = [
  'Why is this detail important before starting?',
  'Give me a polite way to ask the client.',
  'What risks happen if we skip this decision?',
];

export function ResolveView({
  result,
  sourceText,
  initialSelectedItemId,
  initialTab,
  resolutionRecords,
  onClearInitialSelection,
  onApplyResolution,
  onSavePending,
  onUndoResolution,
  onOpenBriefEditor,
  onNotify,
}: ResolveViewProps) {
  const [selectedItem, setSelectedItem] = useState<AnalysisItem | null>(null);
  const [activeTab, setActiveTab] = useState<ResolutionTab>('guided');

  // Option A: Guided Questions state
  const [guidedLoading, setGuidedLoading] = useState(false);
  const [guidedError, setGuidedError] = useState<string | null>(null);
  const [guidedQuestions, setGuidedQuestions] = useState<GuidedQuestion[]>([]);
  const [guidedIndex, setGuidedIndex] = useState(0);
  const [guidedAnswers, setGuidedAnswers] = useState<Record<number, string>>({});
  const [evalLoading, setEvalLoading] = useState(false);
  const [evaluation, setEvaluation] = useState<ResolutionEvaluation | null>(null);
  const [overrideStatus, setOverrideStatus] = useState<'confirmed' | 'unclear'>('unclear');

  // Option B: AI Suggested Remedy state
  const [remedyLoading, setRemedyLoading] = useState(false);
  const [remedyError, setRemedyError] = useState<string | null>(null);
  const [remedy, setRemedy] = useState<RemedyResult | null>(null);
  const [clientConfirmedAnswer, setClientConfirmedAnswer] = useState('');
  const [hasClientApprovalCheck, setHasClientApprovalCheck] = useState(false);

  // Option C: Contextual AI Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Dashboard metrics derived dynamically from live missing list + resolution records
  const appliedRecords = resolutionRecords.filter((r) => r.state === 'applied');
  const pendingRecords = resolutionRecords.filter((r) => r.state === 'pending');
  const remainingMissing = result.missing.length;
  const totalMissingBaseline = remainingMissing + appliedRecords.length;
  const resolutionPct =
    totalMissingBaseline > 0
      ? Math.round((appliedRecords.length / totalMissingBaseline) * 100)
      : 100;

  function openItem(item: AnalysisItem, tab: ResolutionTab = 'guided') {
    setSelectedItem(item);
    setActiveTab(tab);
    setGuidedQuestions([]);
    setGuidedIndex(0);
    setGuidedAnswers({});
    setGuidedError(null);
    setEvaluation(null);
    setRemedy(null);
    setRemedyError(null);
    setClientConfirmedAnswer('');
    setHasClientApprovalCheck(false);
    setChatMessages([]);
    setChatInput('');
    setChatError(null);
    if (tab === 'remedy') {
      void fetchRemedy(item);
    } else if (tab === 'guided') {
      void fetchGuidedQuestions(item);
    }
  }

  useEffect(() => {
    if (!initialSelectedItemId && !initialTab) return;
    const target = initialSelectedItemId
      ? result.missing.find((m) => m.id === initialSelectedItemId)
      : result.missing[0];
    if (target) {
      openItem(target, initialTab ?? 'guided');
    }
    onClearInitialSelection();
  }, [initialSelectedItemId, initialTab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, chatLoading]);

  async function fetchGuidedQuestions(item: AnalysisItem) {
    setGuidedLoading(true);
    setGuidedError(null);
    setEvaluation(null);
    try {
      const res = await fetch('/api/resolve/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          missingTitle: item.title,
          missingDetail: item.detail,
          sourceText,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        questions?: GuidedQuestion[];
        error?: string;
      } | null;
      if (!res.ok || !data?.questions?.length) {
        throw new Error(data?.error || 'Could not generate guided questions right now.');
      }
      setGuidedQuestions(data.questions);
      setGuidedIndex(0);
    } catch (err) {
      setGuidedError(
        err instanceof Error ? err.message : 'Unable to load guided questions.'
      );
    } finally {
      setGuidedLoading(false);
    }
  }

  async function fetchRemedy(item: AnalysisItem) {
    if (remedy || remedyLoading) return;
    setRemedyLoading(true);
    setRemedyError(null);
    try {
      const res = await fetch('/api/resolve/remedy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          missingTitle: item.title,
          missingDetail: item.detail,
          sourceText,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        remedy?: RemedyResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.remedy) {
        throw new Error(data?.error || 'Could not generate a suggested remedy right now.');
      }
      setRemedy(data.remedy);
    } catch (err) {
      setRemedyError(err instanceof Error ? err.message : 'Unable to load remedy.');
    } finally {
      setRemedyLoading(false);
    }
  }

  async function evaluateAnswers() {
    if (!selectedItem || guidedQuestions.length === 0) return;
    const answers: GuidedAnswer[] = guidedQuestions
      .map((q, idx) => ({
        question: q.question,
        answer: (guidedAnswers[idx] || '').trim(),
      }))
      .filter((a) => a.answer.length > 0);

    if (answers.length === 0) {
      onNotify('Please answer at least one question before evaluating.', 'error');
      return;
    }

    setEvalLoading(true);
    setGuidedError(null);
    try {
      const res = await fetch('/api/resolve/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          missingTitle: selectedItem.title,
          missingDetail: selectedItem.detail,
          sourceText,
          answers,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        evaluation?: ResolutionEvaluation;
        error?: string;
      } | null;
      if (!res.ok || !data?.evaluation) {
        throw new Error(data?.error || 'Could not evaluate your answers right now.');
      }
      setEvaluation(data.evaluation);
      setOverrideStatus(data.evaluation.suggestedStatus);
    } catch (err) {
      setGuidedError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setEvalLoading(false);
    }
  }

  async function sendResolutionChat(messageText?: string) {
    if (!selectedItem || chatLoading) return;
    const text = (messageText ?? chatInput).trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: `rc-u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatError(null);
    setChatLoading(true);

    const priorAnswers = guidedQuestions
      .map((q, idx) =>
        guidedAnswers[idx]?.trim()
          ? { role: 'user', content: `Q: ${q.question} — A: ${guidedAnswers[idx].trim()}` }
          : null
      )
      .filter((x): x is { role: string; content: string } => x !== null);

    try {
      const res = await fetch('/api/resolve/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          missingTitle: selectedItem.title,
          missingDetail: selectedItem.detail,
          sourceText,
          priorAnswers,
          history: chatMessages.map((m) => ({ role: m.role, content: m.content })),
          message: text,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        reply?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.reply) {
        throw new Error(data?.error || 'Assistant could not respond right now.');
      }
      setChatMessages([
        ...nextHistory,
        { id: `rc-a-${Date.now()}`, role: 'assistant', content: data.reply },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat request failed.');
    } finally {
      setChatLoading(false);
    }
  }

  function handleTabSwitch(tab: ResolutionTab) {
    setActiveTab(tab);
    if (tab === 'remedy' && selectedItem && !remedy) {
      void fetchRemedy(selectedItem);
    }
  }

  function handleApplyGuidedEvaluation() {
    if (!selectedItem || !evaluation) return;
    const summary = guidedQuestions
      .map((q, idx) => (guidedAnswers[idx] ? `${q.question} -> ${guidedAnswers[idx]}` : ''))
      .filter(Boolean)
      .join(' | ');

    onApplyResolution({
      originalItem: selectedItem,
      method: 'guided',
      status: overrideStatus,
      updatedTitle: evaluation.updatedTitle,
      updatedDetail: evaluation.updatedDetail,
      briefLine: evaluation.briefLine,
      userAnswerSummary: summary,
    });
    setSelectedItem(null);
  }

  function handleRemedyResolveConfirmed() {
    if (!selectedItem) return;
    const trimmed = clientConfirmedAnswer.trim();
    if (!hasClientApprovalCheck) {
      onNotify('Please confirm that the client has approved this detail first.', 'error');
      return;
    }
    if (!trimmed) {
      onNotify('Enter the actual confirmed detail provided by the client.', 'error');
      return;
    }
    onApplyResolution({
      originalItem: selectedItem,
      method: 'remedy',
      status: 'confirmed',
      updatedTitle: selectedItem.title,
      updatedDetail: trimmed,
      briefLine: `${selectedItem.title}: ${trimmed}`,
      userAnswerSummary: trimmed,
    });
    setSelectedItem(null);
  }

  function handleRemedyPending() {
    if (!selectedItem) return;
    onSavePending({
      originalItem: selectedItem,
      method: 'remedy',
      note:
        clientConfirmedAnswer.trim() ||
        'Follow-up message prepared — awaiting client confirmation.',
    });
    setSelectedItem(null);
  }

  /* ---- Dedicated 3-Option Resolution Panel ---- */
  if (selectedItem) {
    const currentQ = guidedQuestions[guidedIndex];
    const currentAnswer = guidedAnswers[guidedIndex] ?? '';
    const allAnswered =
      guidedQuestions.length > 0 &&
      guidedQuestions.every((_, idx) => Boolean(guidedAnswers[idx]?.trim()));

    return (
      <div className="space-y-6 animate-view-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedItem(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 transition-colors hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Missing Items
          </button>
          <span className="font-mono text-xs text-slate-400">
            Resolving missing requirement
          </span>
        </div>

        {/* Selected Missing Item Header */}
        <div className="rounded-2xl border border-rose-500/35 bg-gradient-to-br from-rose-500/[0.12] via-[#0F172A] to-[#0F172A] p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30 shrink-0">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold tracking-wider text-rose-300 uppercase">
                Missing Requirement
              </p>
              <h1 className="font-display mt-1 text-2xl font-bold text-white">
                {selectedItem.title}
              </h1>
              {selectedItem.detail && (
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {selectedItem.detail}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 3 Resolution Option Tabs */}
        <div
          role="tablist"
          aria-label="Resolution options"
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {(
            [
              {
                id: 'guided',
                label: 'Option A: Guided Questions',
                desc: '3 tailored questions one at a time',
                Icon: HelpCircle,
              },
              {
                id: 'remedy',
                label: 'Option B: AI Suggested Remedy',
                desc: 'Steps, example & client message',
                Icon: Lightbulb,
              },
              {
                id: 'assistant',
                label: 'Option C: Ask AI Assistant',
                desc: 'Chat with full project context',
                Icon: MessageSquare,
              },
            ] as const
          ).map((opt) => {
            const active = activeTab === opt.id;
            const Icon = opt.Icon;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabSwitch(opt.id)}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-violet-500/60 bg-gradient-to-br from-violet-600/20 to-blue-600/10 text-white ring-1 ring-violet-500/30'
                    : 'border-slate-700/70 bg-slate-900/60 text-slate-300 hover:border-slate-600 hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                    active ? 'bg-violet-500/30 text-violet-200' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold">{opt.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* OPTION A: GUIDED QUESTIONS */}
        {activeTab === 'guided' && (
          <div className="rounded-2xl border border-slate-700/70 dark-card p-6 sm:p-8 space-y-6">
            {guidedLoading && (
              <div role="status" className="flex items-center gap-3 py-8 text-slate-300">
                <Loader2 className="h-5 w-5 animate-spin text-violet-400" aria-hidden="true" />
                <span className="text-sm">Generating 3 tailored questions for &ldquo;{selectedItem.title}&rdquo;...</span>
              </div>
            )}

            {guidedError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
              >
                <span>{guidedError}</span>
                <button
                  type="button"
                  onClick={() => void fetchGuidedQuestions(selectedItem)}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {!guidedLoading && evaluation && (
              <div className="space-y-5 animate-view-in">
                <div className="flex items-center gap-2 text-violet-300 text-xs font-semibold uppercase tracking-wide">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  AI Review of Your Answers
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-[#080F20] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-white">
                      {evaluation.updatedTitle}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                        overrideStatus === 'confirmed'
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {overrideStatus === 'confirmed' ? 'Confirmed' : 'Unclear'}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {evaluation.updatedDetail}
                  </p>
                  <p className="text-xs text-slate-400">
                    Reasoning: {evaluation.reasoning}
                  </p>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-300">
                    <span className="font-semibold text-slate-200">Brief line to add: </span>
                    {evaluation.briefLine}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span className="font-semibold">Save status as:</span>
                  <button
                    type="button"
                    onClick={() => setOverrideStatus('confirmed')}
                    className={`rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                      overrideStatus === 'confirmed'
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    Confirmed (Client decided)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverrideStatus('unclear')}
                    className={`rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                      overrideStatus === 'unclear'
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    Unclear (Needs follow-up)
                  </button>
                </div>

                {evaluation.needsClientConfirmation && (
                  <p className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                    These answers still look tentative or need explicit client sign-off. Consider saving as Unclear until confirmed.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEvaluation(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Edit Answers
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyGuidedEvaluation}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer min-h-[42px]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Apply Update &amp; Update Brief
                  </button>
                </div>
              </div>
            )}

            {!guidedLoading && !evaluation && currentQ && (
              <div className="space-y-5 animate-view-in" key={currentQ.id}>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-violet-300 tabular-nums">
                      Question {guidedIndex + 1} of {guidedQuestions.length}
                    </span>
                    <span className="font-mono tabular-nums">
                      {Math.round(((guidedIndex + 1) / guidedQuestions.length) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all duration-300"
                      style={{
                        width: `${((guidedIndex + 1) / guidedQuestions.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {currentQ.question}
                  </h2>
                  {currentQ.whyAsking && (
                    <p className="mt-1 text-xs text-slate-400">{currentQ.whyAsking}</p>
                  )}
                </div>

                {currentQ.options.length > 0 && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentQ.options.map((opt, idx) => {
                      const picked = currentAnswer === opt;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setGuidedAnswers((prev) => ({ ...prev, [guidedIndex]: opt }))
                          }
                          className={`rounded-xl border px-4 py-3 text-left text-sm transition-all cursor-pointer ${
                            picked
                              ? 'border-violet-500 bg-violet-500/20 text-white ring-1 ring-violet-500/40'
                              : 'border-slate-700/80 bg-slate-900/60 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="guided-custom-answer"
                    className="block text-xs font-semibold text-slate-300 mb-1.5"
                  >
                    Custom answer (or refine the selected option)
                  </label>
                  <textarea
                    id="guided-custom-answer"
                    rows={3}
                    value={currentAnswer}
                    onChange={(e) =>
                      setGuidedAnswers((prev) => ({
                        ...prev,
                        [guidedIndex]: e.target.value,
                      }))
                    }
                    placeholder="Type the actual answer or note what still needs client confirmation..."
                    className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={guidedIndex === 0}
                    onClick={() => setGuidedIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </button>

                  {guidedIndex + 1 < guidedQuestions.length ? (
                    <button
                      type="button"
                      disabled={!currentAnswer.trim()}
                      onClick={() => setGuidedIndex((i) => i + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 cursor-pointer"
                    >
                      Next Question
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={evalLoading || !allAnswered}
                      onClick={() => void evaluateAnswers()}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 cursor-pointer"
                    >
                      {evalLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Analysing Answers...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" aria-hidden="true" />
                          Review Updated Requirement
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* OPTION B: AI SUGGESTED REMEDY */}
        {activeTab === 'remedy' && (
          <div className="rounded-2xl border border-slate-700/70 dark-card p-6 sm:p-8 space-y-6">
            {remedyLoading && (
              <div role="status" className="flex items-center gap-3 py-8 text-slate-300">
                <Loader2 className="h-5 w-5 animate-spin text-violet-400" aria-hidden="true" />
                <span className="text-sm">Drafting remedy steps and client message...</span>
              </div>
            )}

            {remedyError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
              >
                <span>{remedyError}</span>
                <button
                  type="button"
                  onClick={() => void fetchRemedy(selectedItem)}
                  className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {remedy && (
              <div className="space-y-6 animate-view-in">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-[#080F20] p-5">
                    <h2 className="font-display text-sm font-bold text-white">
                      Why This Information Is Needed
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {remedy.whyNeeded}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#080F20] p-5">
                    <h2 className="font-display text-sm font-bold text-white">
                      Practical Example
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {remedy.practicalExample}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#080F20] p-5">
                  <h2 className="font-display text-sm font-bold text-white">
                    Recommended Steps to Obtain It
                  </h2>
                  <ol className="mt-3 space-y-2 text-sm text-slate-300">
                    {remedy.recommendedSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs font-bold text-violet-400 mt-0.5 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-violet-200">
                      Suggested Message to Send to Your Client
                    </h2>
                    <CopyButton
                      text={remedy.clientMessage}
                      label="Copy Message"
                      theme="dark"
                      onCopied={() => onNotify('Client message copied to clipboard.', 'success')}
                      onCopyError={() => onNotify('Could not copy automatically.', 'error')}
                    />
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                    {remedy.clientMessage}
                  </p>
                </div>

                {/* Confirmation Gate — NEVER marks resolved silently */}
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-5 space-y-4">
                  <h3 className="font-display text-sm font-bold text-white">
                    Record Client Confirmation
                  </h3>
                  <textarea
                    rows={3}
                    aria-label="Confirmed client response"
                    value={clientConfirmedAnswer}
                    onChange={(e) => setClientConfirmedAnswer(e.target.value)}
                    placeholder="Once the client replies, paste their confirmed decision here..."
                    className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                  />
                  <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasClientApprovalCheck}
                      onChange={(e) => setHasClientApprovalCheck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 accent-emerald-500 shrink-0"
                    />
                    <span>I have actual confirmation from the client for the decision entered above (do not check for guesses or assumptions).</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleRemedyResolveConfirmed}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Mark as Confirmed
                    </button>
                    <button
                      type="button"
                      onClick={handleRemedyPending}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      Save as Pending Confirmation
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* OPTION C: ASK AI ASSISTANT */}
        {activeTab === 'assistant' && (
          <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/60 px-5 py-3.5">
              <div>
                <h2 className="font-display text-sm font-bold text-white">
                  Resolution AI Assistant
                </h2>
                <p className="text-xs text-slate-400">
                  Understands this project, &ldquo;{selectedItem.title}&rdquo;, and any guided answers you entered.
                </p>
              </div>
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setChatMessages([]);
                    setChatError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Clear Chat
                </button>
              )}
            </div>

            <div className="max-h-96 min-h-[260px] overflow-y-auto space-y-3 p-5 bg-[#080F20]">
              {chatMessages.length === 0 ? (
                <div className="space-y-4 py-4">
                  <p className="text-sm text-slate-400">
                    Ask anything about resolving <strong className="text-slate-200">{selectedItem.title}</strong>. Try one of these quick prompts:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ASSISTANT_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void sendResolutionChat(s)}
                        className="rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-500/20 cursor-pointer"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                          : 'border border-slate-700/80 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" aria-hidden="true" />
                    Thinking...
                  </div>
                </div>
              )}

              {chatError && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {chatError}
                </p>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendResolutionChat();
              }}
              className="flex items-center gap-2 border-t border-slate-800 bg-slate-900/70 p-3.5"
            >
              <input
                type="text"
                aria-label="Ask the resolution assistant"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatLoading}
                placeholder="Ask a question about this missing requirement..."
                className="flex-1 rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none min-h-[42px]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Send message"
                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  /* ---- Resolution Dashboard Overview ---- */
  return (
    <div className="space-y-8 animate-view-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Smart Resolution System
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            Resolve Missing Information
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Turn identified gaps into clear decisions using Guided Questions, AI Suggested Remedies, or the Resolution Assistant.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBriefEditor}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          Open Brief Editor
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Resolution Dashboard Metrics */}
      <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
        <div className="grid grid-cols-2 divide-y divide-slate-800/80 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4">
            <p className="text-xs text-slate-400">Total Missing</p>
            <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {totalMissingBaseline}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-emerald-300">Resolved</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
              {appliedRecords.length}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-rose-300">Remaining</p>
            <p className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
              {remainingMissing}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-violet-300">Resolution %</p>
            <p className="mt-1 font-mono text-2xl font-bold text-violet-300 tabular-nums">
              {resolutionPct}%
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="text-xs text-amber-300">Pending Client</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {pendingRecords.length}
            </p>
          </div>
        </div>
        <div className="border-t border-slate-800/80 bg-slate-950/40 px-6 py-3.5">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
            role="progressbar"
            aria-valuenow={resolutionPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Missing information resolution progress"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${resolutionPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Unresolved Missing Requirement Cards */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white">
          Open Missing Requirements ({result.missing.length})
        </h2>

        {result.missing.length === 0 ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" aria-hidden="true" />
            <p className="font-display mt-3 text-lg font-bold text-white">
              All missing requirements resolved!
            </p>
            <p className="mt-1 text-sm text-slate-300">
              Review your updated counts on Analysis Results or polish the brief document.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {result.missing.map((item) => {
              const pendingRecord = pendingRecords.find(
                (r) => r.originalMissingItem.id === item.id
              );
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-rose-500/25 dark-card p-6 transition-all hover:border-violet-500/45"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-white leading-snug">
                        {item.title}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                          pendingRecord
                            ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                            : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {pendingRecord ? 'Pending Client' : 'Missing'}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs leading-relaxed text-slate-300">
                      <p>
                        <strong className="text-slate-100">Why it is missing: </strong>
                        {item.detail || 'Not specified anywhere in the original client request.'}
                      </p>
                      <p>
                        <strong className="text-slate-100">Why it matters: </strong>
                        Leaving this undecided can cause rework, timeline delays, or pricing misunderstandings.
                      </p>
                      <p>
                        <strong className="text-slate-100">Recommended solution: </strong>
                        Clarify with 3 guided questions, copy a suggested client message, or ask the AI assistant.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                    <button
                      type="button"
                      onClick={() => openItem(item)}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer min-h-[38px]"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Resolve This
                    </button>
                    {pendingRecord && (
                      <button
                        type="button"
                        onClick={() => onUndoResolution(pendingRecord.id)}
                        className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                      >
                        Clear pending flag
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Resolved Items Audit Trail with Undo */}
      {appliedRecords.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            Resolved Items &amp; Source History ({appliedRecords.length})
          </h2>
          <div className="space-y-3">
            {appliedRecords.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-500/25 dark-card-soft p-5 sm:flex-row sm:items-start"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{rec.updatedTitle}</h3>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        rec.appliedStatus === 'confirmed'
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                          : 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      Moved to {rec.appliedStatus === 'confirmed' ? 'Confirmed' : 'Unclear'}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Source: {rec.method === 'guided' ? 'Guided Questions' : 'Client Confirmed Remedy'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{rec.updatedDetail}</p>
                  <p className="text-[11px] text-slate-500">
                    Originally missing: &ldquo;{rec.originalMissingItem.title}&rdquo; (original client request preserved unchanged)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onUndoResolution(rec.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Undo
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
