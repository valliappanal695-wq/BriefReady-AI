import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnalysisItem,
  AnalyzeApiResponse,
  BriefAnalysisResult,
  ChecklistItem,
  ClientQuestion,
  ProjectBrief,
  ResolutionMethod,
  ResolutionRecord,
} from './types/brief';
import { SAMPLE_REQUESTS } from './data/samples';
import { formatFullReportAsText } from './utils/formatting';
import { calculateRequirementMetrics, calculateTaskMetrics } from './utils/metrics';
import { Header, type AppView } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { OrbitalHome, type AnalysisFilterPreset } from './components/OrbitalHome';
import { OrbitHubView } from './components/OrbitHubView';
import { CopyButton } from './components/CopyButton';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { ResultsSummaryCard } from './components/ResultsSummaryCard';
import { AnalysisView } from './components/AnalysisView';
import { BriefView } from './components/BriefView';
import { ChecklistView } from './components/ChecklistView';
import { QuestionsView } from './components/QuestionsView';
import { QuickChallengeView } from './components/QuickChallengeView';
import { QualityView } from './components/QualityView';
import { AboutView } from './components/AboutView';
import { EmptyWorkspaceState } from './components/EmptyWorkspaceState';
import { ResolveView, type ResolutionTab } from './components/ResolveView';
import { FloatingHelpChat } from './components/FloatingHelpChat';

const MIN_CHARS = 15;
const MAX_CHARS = 40000;

type InputSourceType = 'client_message' | 'project_notes';
type BriefPageTab = 'document' | 'questions';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

interface SessionReviewRecord {
  id: string;
  analyzedAt: string;
  sourceType: InputSourceType;
  sourceText: string;
  result: BriefAnalysisResult;
  resolutionRecords: ResolutionRecord[];
}

const VALID_VIEWS: AppView[] = [
  'home',
  'workspace',
  'resolution-center',
  'management',
  'review',
  'results',
  'resolve',
  'brief',
  'deliverables',
  'questions',
  'progress',
  'challenge',
  'quality',
  'about',
];

function parseHashToView(): AppView {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (!raw) return 'home';
  return VALID_VIEWS.includes(raw as AppView) ? (raw as AppView) : 'home';
}

const INPUT_GUIDANCE: Record<
  InputSourceType,
  { label: string; helper: string; placeholder: string }
> = {
  client_message: {
    label: 'Client message',
    helper: 'Paste the email, WhatsApp, or Slack message exactly as your client wrote it.',
    placeholder: `Hi there,

We are launching a new local coffee subscription site soon and need a fresh, modern website that works great on phones.

Customers should be able to browse roasts, choose weekly or monthly deliveries, and pause anytime. Let us know how fast you can build this and a rough cost estimate!`,
  },
  project_notes: {
    label: 'Project notes',
    helper: 'Paste rough discovery call notes, bullet points, or a draft brief to check for gaps.',
    placeholder: `Meeting notes — Inventory Tracker Tool
- Warehouse staff need a simple way to log incoming boxes
- Export weekly summary for manager
- Wants barcode scanning maybe? Need to check budget
- Target rollout sometime next quarter`,
  },
};

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() => parseHashToView());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sourceType, setSourceType] = useState<InputSourceType>('client_message');
  const [projectText, setProjectText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<BriefAnalysisResult | null>(null);
  const [analyzedSource, setAnalyzedSource] = useState('');
  const [recentReviews, setRecentReviews] = useState<SessionReviewRecord[]>([]);
  const [resolutionRecords, setResolutionRecords] = useState<ResolutionRecord[]>([]);
  const [pendingResolveItemId, setPendingResolveItemId] = useState<string | null>(null);
  const [pendingResolveTab, setPendingResolveTab] = useState<ResolutionTab | null>(null);
  const [analysisFilterPreset, setAnalysisFilterPreset] = useState<AnalysisFilterPreset>('all');
  const [helpChatOpen, setHelpChatOpen] = useState(false);

  const [briefTab, setBriefTab] = useState<BriefPageTab>('document');
  const [showSource, setShowSource] = useState(false);
  const [showSampleMenu, setShowSampleMenu] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sampleMenuRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const charCount = projectText.length;
  const wordCount = projectText.trim() ? projectText.trim().split(/\s+/).length : 0;

  // Keep hash routing synced with browser Back / Forward buttons.
  useEffect(() => {
    function onHashChange() {
      setActiveView(parseHashToView());
      setConfirmReset(false);
      setShowSampleMenu(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!showSampleMenu) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        sampleMenuRef.current &&
        !sampleMenuRef.current.contains(event.target as Node)
      ) {
        setShowSampleMenu(false);
      }
    }
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setShowSampleMenu(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showSampleMenu]);

  function notify(message: string, tone: 'success' | 'error' = 'success') {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }

  function navigateView(
    view: AppView,
    options?: {
      analysisFilter?: AnalysisFilterPreset;
      resolveTab?: ResolutionTab;
    }
  ) {
    if (view === 'results') {
      setAnalysisFilterPreset(options?.analysisFilter ?? 'all');
    }
    if (view === 'resolve' && options?.resolveTab) {
      setPendingResolveTab(options.resolveTab);
    }
    setActiveView(view);
    setConfirmReset(false);
    setShowSampleMenu(false);
    const targetHash = view === 'home' ? '#/' : `#/${view}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startNewReview(clearDraft = false) {
    if (clearDraft) {
      setProjectText('');
      setInputError(null);
      setApiError(null);
      setShowSource(false);
    }
    navigateView('review');
    window.setTimeout(() => textareaRef.current?.focus(), 180);
  }

  function syncActiveReviewResult(
    nextResult: BriefAnalysisResult,
    nextRecords?: ResolutionRecord[]
  ) {
    setAnalysisResult(nextResult);
    if (nextRecords !== undefined) {
      setResolutionRecords(nextRecords);
    }
    if (activeReviewId) {
      setRecentReviews((prev) =>
        prev.map((rec) =>
          rec.id === activeReviewId
            ? {
                ...rec,
                result: nextResult,
                resolutionRecords:
                  nextRecords !== undefined ? nextRecords : rec.resolutionRecords,
              }
            : rec
        )
      );
    }
  }

  function loadSample(sampleText: string, label: string) {
    setProjectText(sampleText);
    setSourceType('client_message');
    setInputError(null);
    setApiError(null);
    setShowSampleMenu(false);
    navigateView('review');
    notify(`Loaded "${label}" sample request.`, 'success');
    window.setTimeout(() => textareaRef.current?.focus(), 160);
  }

  async function runAnalysis(sourceOverride?: string) {
    if (isAnalyzing) return;

    const rawText = sourceOverride !== undefined ? sourceOverride : projectText;
    const trimmed = rawText.trim();

    setInputError(null);
    setApiError(null);
    setShowSampleMenu(false);

    if (!trimmed) {
      setInputError('Please paste a client request or project notes before analysing.');
      navigateView('review');
      window.setTimeout(() => textareaRef.current?.focus(), 100);
      return;
    }

    if (trimmed.length < MIN_CHARS) {
      setInputError(
        `Please enter at least ${MIN_CHARS} characters so there is enough context to analyse.`
      );
      navigateView('review');
      window.setTimeout(() => textareaRef.current?.focus(), 100);
      return;
    }

    if (trimmed.length > MAX_CHARS) {
      setInputError(
        `Your text exceeds ${MAX_CHARS.toLocaleString()} characters. Please shorten or split the text.`
      );
      navigateView('review');
      window.setTimeout(() => textareaRef.current?.focus(), 100);
      return;
    }

    setIsAnalyzing(true);
    setConfirmReset(false);
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeoutId = window.setTimeout(() => controller.abort(), 60000);

    try {
      const textWithContext =
        sourceType === 'project_notes'
          ? `[Source type: Discovery / Project Notes]\n\n${trimmed}`
          : trimmed;

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectText: textWithContext }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnalyzeApiResponse & { error?: string })
        | null;

      if (!response.ok || !payload?.result) {
        const message =
          payload?.error ||
          'We could not complete the analysis right now. Please check your connection and try again.';
        setApiError(message);
        navigateView('review');
        notify(message, 'error');
        return;
      }

      const reviewId = `rev-${Date.now()}`;
      const newRecord: SessionReviewRecord = {
        id: reviewId,
        analyzedAt: payload.analyzedAt || new Date().toISOString(),
        sourceType,
        sourceText: trimmed,
        result: payload.result,
        resolutionRecords: [],
      };

      setActiveReviewId(reviewId);
      setAnalysisResult(payload.result);
      setAnalyzedSource(trimmed);
      setResolutionRecords([]);
      setPendingResolveItemId(null);
      setRecentReviews((prev) => [newRecord, ...prev].slice(0, 12));
      setShowSource(false);
      setBriefTab('document');
      notify('Analysis complete! Explore results, brief editor, and progress.', 'success');
      navigateView('results');
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const message = isAbort
        ? 'The analysis request timed out. Please try again with the same text or a shorter section.'
        : 'Unable to reach the analysis service. Please check your network connection and try again.';
      setApiError(message);
      navigateView('review');
      notify(message, 'error');
    } finally {
      window.clearTimeout(timeoutId);
      setIsAnalyzing(false);
    }
  }

  function handleResetConfirmed() {
    setProjectText('');
    setAnalysisResult(null);
    setAnalyzedSource('');
    setActiveReviewId(null);
    setResolutionRecords([]);
    setPendingResolveItemId(null);
    setInputError(null);
    setApiError(null);
    setShowSource(false);
    setConfirmReset(false);
    notify('Active review cleared.', 'success');
    navigateView('review');
    window.setTimeout(() => textareaRef.current?.focus(), 140);
  }

  function openRecentReview(record: SessionReviewRecord) {
    setActiveReviewId(record.id);
    setSourceType(record.sourceType);
    setAnalysisResult(record.result);
    setAnalyzedSource(record.sourceText);
    setProjectText(record.sourceText);
    setResolutionRecords(record.resolutionRecords || []);
    setPendingResolveItemId(null);
    setInputError(null);
    setApiError(null);
    setShowSource(false);
    setConfirmReset(false);
    navigateView('results');
  }

  function deleteRecentReview(id: string) {
    setRecentReviews((prev) => prev.filter((item) => item.id !== id));
    if (activeReviewId === id) setActiveReviewId(null);
    notify('Removed from session history.', 'success');
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void runAnalysis();
    }
  }

  function updateCategory(
    category: 'confirmed' | 'unclear' | 'missing',
    items: AnalysisItem[]
  ) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, [category]: items });
  }

  function updateBrief(brief: ProjectBrief) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, brief });
  }

  function updateTitle(projectTitle: string) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, projectTitle });
  }

  function updateChecklist(checklist: ChecklistItem[]) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, checklist });
  }

  function updateQuestions(questions: ClientQuestion[]) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, questions });
  }

  function openResolveForItem(itemId: string) {
    setPendingResolveItemId(itemId);
    navigateView('resolve');
  }

  function handleApplyResolution(params: {
    originalItem: AnalysisItem;
    method: ResolutionMethod;
    status: 'confirmed' | 'unclear';
    updatedTitle: string;
    updatedDetail: string;
    briefLine: string;
    userAnswerSummary: string;
  }) {
    if (!analysisResult) return;
    const {
      originalItem,
      method,
      status,
      updatedTitle,
      updatedDetail,
      briefLine,
      userAnswerSummary,
    } = params;

    const createdItemId = `res-${Date.now()}`;
    const resolvedItem: AnalysisItem = {
      id: createdItemId,
      title: updatedTitle.trim() || originalItem.title,
      detail: updatedDetail.trim() || originalItem.detail,
      quote: '',
      source: 'resolution',
      resolutionNote: userAnswerSummary.trim(),
    };

    const nextMissing = analysisResult.missing.filter((item) => item.id !== originalItem.id);
    const nextTargetList = [...analysisResult[status], resolvedItem];

    // Sync brief arrays conservatively so original client evidence remains distinct.
    const titleNeedle = originalItem.title.toLowerCase().trim();
    const titleTokens = titleNeedle.split(/\s+/).filter((t) => t.length > 3);
    const matchIndex = analysisResult.brief.missingInformation.findIndex((line) => {
      const lower = line.toLowerCase();
      if (titleNeedle && lower.includes(titleNeedle)) return true;
      return titleTokens.length >= 2 && titleTokens.filter((t) => lower.includes(t)).length >= 2;
    });

    let removedBriefMissingLine: string | undefined;
    const nextBriefMissing = [...analysisResult.brief.missingInformation];
    if (matchIndex !== -1) {
      removedBriefMissingLine = nextBriefMissing[matchIndex];
      nextBriefMissing.splice(matchIndex, 1);
    }

    const formattedBriefLine =
      briefLine.trim() || `${resolvedItem.title}: ${resolvedItem.detail}`;
    const taggedBriefLine = `${formattedBriefLine} (Added via resolution)`;

    const nextBrief: ProjectBrief = {
      ...analysisResult.brief,
      missingInformation: nextBriefMissing,
      confirmedRequirements:
        status === 'confirmed'
          ? [...analysisResult.brief.confirmedRequirements, taggedBriefLine]
          : analysisResult.brief.confirmedRequirements,
      unclearRequirements:
        status === 'unclear'
          ? [...analysisResult.brief.unclearRequirements, taggedBriefLine]
          : analysisResult.brief.unclearRequirements,
    };

    const nextResult: BriefAnalysisResult = {
      ...analysisResult,
      missing: nextMissing,
      [status]: nextTargetList,
      brief: nextBrief,
    };

    const record: ResolutionRecord = {
      id: `rec-${Date.now()}`,
      originalMissingItem: originalItem,
      method,
      state: 'applied',
      appliedStatus: status,
      createdItemId,
      updatedTitle: resolvedItem.title,
      updatedDetail: resolvedItem.detail,
      userAnswerSummary: userAnswerSummary.trim(),
      resolvedAt: new Date().toISOString(),
      removedBriefMissingLine,
      addedBriefLine: taggedBriefLine,
    };

    const nextRecords = [
      record,
      ...resolutionRecords.filter(
        (r) => !(r.state === 'pending' && r.originalMissingItem.id === originalItem.id)
      ),
    ];

    syncActiveReviewResult(nextResult, nextRecords);
    notify(
      status === 'confirmed'
        ? 'Requirement marked Confirmed and synced to brief.'
        : 'Saved as Unclear (awaiting client confirmation) and synced to brief.',
      'success'
    );
  }

  function handleSavePending(params: {
    originalItem: AnalysisItem;
    method: ResolutionMethod;
    note: string;
  }) {
    if (!analysisResult) return;
    const { originalItem, method, note } = params;
    const record: ResolutionRecord = {
      id: `pend-${Date.now()}`,
      originalMissingItem: originalItem,
      method,
      state: 'pending',
      updatedTitle: originalItem.title,
      updatedDetail: originalItem.detail,
      userAnswerSummary: note.trim() || 'Follow-up saved; awaiting client confirmation.',
      resolvedAt: new Date().toISOString(),
    };
    const nextRecords = [
      record,
      ...resolutionRecords.filter(
        (r) => !(r.state === 'pending' && r.originalMissingItem.id === originalItem.id)
      ),
    ];
    syncActiveReviewResult(analysisResult, nextRecords);
    notify('Saved as pending client confirmation. Item stays in Missing.', 'success');
  }

  function handleUndoResolution(recordId: string) {
    if (!analysisResult) return;
    const target = resolutionRecords.find((r) => r.id === recordId);
    if (!target) return;

    const nextRecords = resolutionRecords.filter((r) => r.id !== recordId);

    if (target.state === 'pending') {
      syncActiveReviewResult(analysisResult, nextRecords);
      notify('Pending confirmation flag removed.', 'success');
      return;
    }

    const appliedStatus = target.appliedStatus || 'unclear';
    const nextTargetList = target.createdItemId
      ? analysisResult[appliedStatus].filter((item) => item.id !== target.createdItemId)
      : analysisResult[appliedStatus];

    const alreadyInMissing = analysisResult.missing.some(
      (item) => item.id === target.originalMissingItem.id
    );
    const nextMissing = alreadyInMissing
      ? analysisResult.missing
      : [target.originalMissingItem, ...analysisResult.missing];

    const nextBrief: ProjectBrief = {
      ...analysisResult.brief,
      missingInformation: target.removedBriefMissingLine
        ? [target.removedBriefMissingLine, ...analysisResult.brief.missingInformation]
        : analysisResult.brief.missingInformation,
      confirmedRequirements:
        appliedStatus === 'confirmed' && target.addedBriefLine
          ? analysisResult.brief.confirmedRequirements.filter(
              (line) => line !== target.addedBriefLine
            )
          : analysisResult.brief.confirmedRequirements,
      unclearRequirements:
        appliedStatus === 'unclear' && target.addedBriefLine
          ? analysisResult.brief.unclearRequirements.filter(
              (line) => line !== target.addedBriefLine
            )
          : analysisResult.brief.unclearRequirements,
    };

    syncActiveReviewResult(
      {
        ...analysisResult,
        missing: nextMissing,
        [appliedStatus]: nextTargetList,
        brief: nextBrief,
      },
      nextRecords
    );
    notify('Resolution undone. Item restored to Missing.', 'success');
  }

  const reqMetrics = analysisResult ? calculateRequirementMetrics(analysisResult) : null;
  const taskMetrics = analysisResult ? calculateTaskMetrics(analysisResult.checklist) : null;
  const guidance = INPUT_GUIDANCE[sourceType];
  const appliedResolutions = resolutionRecords.filter((r) => r.state === 'applied').length;
  const missingBaseline = analysisResult
    ? analysisResult.missing.length + appliedResolutions
    : 0;
  const resolutionPct =
    missingBaseline > 0 ? Math.round((appliedResolutions / missingBaseline) * 100) : 100;

  return (
    <div className="min-h-screen bg-[#050A16] text-slate-100">
      {activeView === 'home' ? (
        <div className="animate-view-in">
          <OrbitalHome
            analysisResult={analysisResult}
            checklistCompleted={taskMetrics?.completed ?? 0}
            checklistTotal={taskMetrics?.total ?? 0}
            onNavigateView={navigateView}
            onOpenHelpChat={() => setHelpChatOpen(true)}
          />
        </div>
      ) : (
        <>
          <Sidebar
            activeView={activeView}
            hasActiveAnalysis={Boolean(analysisResult)}
            requirementTotal={reqMetrics?.total ?? 0}
            missingRemaining={analysisResult?.missing.length ?? 0}
            questionsCount={analysisResult?.questions.length ?? 0}
            checklistCompleted={taskMetrics?.completed ?? 0}
            checklistTotal={taskMetrics?.total ?? 0}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onSelectView={(view) => navigateView(view)}
          />

          <div className="flex min-h-screen flex-col lg:pl-64">
        <Header
          activeView={activeView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateView={navigateView}
          onNewReview={() => startNewReview(false)}
        />

        {/* Toast Notification */}
        {toast && (
          <div
            role={toast.tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className="fixed top-20 right-5 z-50 flex max-w-sm items-start gap-2.5 rounded-2xl border border-slate-700 bg-[#101930] px-4 py-3 text-sm font-medium text-white shadow-2xl no-print animate-view-in"
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
          <div className="mx-auto max-w-6xl">

            {/* DEDICATED ORBIT HUB PAGES */}
            {(activeView === 'workspace' ||
              activeView === 'resolution-center' ||
              activeView === 'management') && (
              <OrbitHubView
                hub={activeView}
                analysisResult={analysisResult}
                checklistCompleted={taskMetrics?.completed ?? 0}
                checklistTotal={taskMetrics?.total ?? 0}
                appliedResolutions={appliedResolutions}
                onNavigateView={navigateView}
                onTrySample={() =>
                  loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                }
                onOpenHelpChat={() => setHelpChatOpen(true)}
              />
            )}

            {/* PAGE 2: NEW PROJECT REVIEW */}
            {activeView === 'review' && (
              <div className="space-y-8 animate-view-in">
                <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
                  <div className="flex flex-col gap-4 border-b border-slate-800/80 bg-slate-900/50 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                    <div>
                      <p className="text-xs font-semibold tracking-wide text-violet-400">
                        Project Review Workspace
                      </p>
                      <h1 className="font-display mt-0.5 text-2xl font-bold tracking-tight text-white">
                        New Project Review
                      </h1>
                      <p className="mt-1 text-sm text-slate-400">
                        Choose your input type and paste the request to generate a full structured review.
                      </p>
                    </div>

                    <div ref={sampleMenuRef} className="relative shrink-0 no-print">
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        aria-expanded={showSampleMenu}
                        aria-haspopup="menu"
                        onClick={() => setShowSampleMenu((prev) => !prev)}
                        className="inline-flex items-center gap-2 rounded-xl border border-violet-500/35 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-200 transition-colors hover:bg-violet-500/20 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                      >
                        Sample Request
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-150 ${showSampleMenu ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      {showSampleMenu && (
                        <div
                          role="menu"
                          aria-label="Choose a sample project request"
                          className="absolute right-0 z-30 mt-2 w-72 overflow-hidden rounded-xl border border-slate-700 bg-[#101930] p-1.5 shadow-2xl"
                        >
                          {SAMPLE_REQUESTS.map((sample) => (
                            <button
                              key={sample.id}
                              type="button"
                              role="menuitem"
                              onClick={() => loadSample(sample.text, sample.label)}
                              className="w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/90 cursor-pointer"
                            >
                              <p className="text-sm font-semibold text-white">{sample.label}</p>
                              <p className="mt-0.5 text-xs text-slate-400">{sample.shortDesc}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-5 p-6 sm:p-8">
                    {/* Client Message / Project Notes Selector */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div
                        role="group"
                        aria-label="Select input type"
                        className="inline-flex w-fit items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/70 p-1"
                      >
                        {(
                          [
                            { id: 'client_message', label: 'Client Message' },
                            { id: 'project_notes', label: 'Project Notes' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isAnalyzing}
                            onClick={() => setSourceType(opt.id)}
                            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                              sourceType === opt.id
                                ? 'bg-slate-800 text-white ring-1 ring-white/10'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <span
                        className={`font-mono text-xs tabular-nums ${
                          charCount > MAX_CHARS ? 'font-semibold text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        {wordCount.toLocaleString()} words · {charCount.toLocaleString()} /{' '}
                        {MAX_CHARS.toLocaleString()} chars
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor="client-request-input"
                        className="block text-sm font-semibold text-slate-200 mb-2"
                      >
                        {guidance.label}
                      </label>
                      <textarea
                        ref={textareaRef}
                        id="client-request-input"
                        rows={10}
                        value={projectText}
                        onChange={(e) => {
                          setProjectText(e.target.value);
                          if (inputError) setInputError(null);
                        }}
                        onKeyDown={handleTextareaKeyDown}
                        disabled={isAnalyzing}
                        aria-invalid={Boolean(inputError)}
                        aria-describedby={inputError ? 'input-error-msg input-hint-msg' : 'input-hint-msg'}
                        placeholder={guidance.placeholder}
                        className={`w-full resize-y rounded-xl border px-4 py-3.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 transition-colors focus:outline-none disabled:opacity-60 ${
                          inputError
                            ? 'border-rose-500/70 bg-rose-500/[0.06] focus:border-rose-400'
                            : 'border-slate-700/90 bg-[#080F20] focus:border-violet-500'
                        }`}
                      />
                      <p id="input-hint-msg" className="mt-2 text-xs text-slate-400">
                        {guidance.helper} Press Ctrl+Enter (Cmd+Enter on Mac) to run analysis.
                      </p>

                      {inputError && (
                        <p
                          id="input-error-msg"
                          role="alert"
                          className="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-rose-300"
                        >
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          {inputError}
                        </p>
                      )}
                    </div>

                    {apiError && (
                      <div
                        role="alert"
                        className="flex flex-col justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="mt-0.5 h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
                          <span>{apiError}</span>
                        </div>
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => void runAnalysis()}
                          className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Try Again
                        </button>
                      </div>
                    )}

                    <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                      <button
                        type="button"
                        disabled={isAnalyzing || !projectText}
                        onClick={() => {
                          setProjectText('');
                          setInputError(null);
                          setApiError(null);
                          textareaRef.current?.focus();
                        }}
                        className="rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                      >
                        Clear
                      </button>

                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={() => void runAnalysis()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition-all duration-150 hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 whitespace-nowrap shrink-0 cursor-pointer min-h-[46px]"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            Analysing Project...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" aria-hidden="true" />
                            Analyse My Project
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {isAnalyzing && <LoadingSkeleton />}

                {/* Session-Only Recent Reviews */}
                {!isAnalyzing && recentReviews.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        <h2 className="font-display text-base font-bold text-white">
                          Recent Reviews (This Session)
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRecentReviews([]);
                          setActiveReviewId(null);
                          notify('Session history cleared.', 'success');
                        }}
                        className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                      >
                        Clear list
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {recentReviews.map((record) => {
                        const m = calculateRequirementMetrics(record.result);
                        const timeLabel = new Date(record.analyzedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                        return (
                          <div
                            key={record.id}
                            className="flex flex-col justify-between rounded-2xl border border-slate-700/70 dark-card-soft p-5"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-display text-base font-bold text-white">
                                  {record.result.projectTitle}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => deleteRecentReview(record.id)}
                                  aria-label={`Remove ${record.result.projectTitle}`}
                                  className="rounded-md p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                                {timeLabel} · {m.confirmed} confirmed · {m.unclear} unclear · {m.missing} missing
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openRecentReview(record)}
                              className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-600 transition-colors cursor-pointer"
                            >
                              Open Results
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* PAGE 3: ANALYSIS RESULTS */}
            {activeView === 'results' && (
              <div className="space-y-8 animate-view-in">
                {!analysisResult || !reqMetrics ? (
                  <EmptyWorkspaceState
                    title="No analysis results yet"
                    description="Run a project review first to see Confirmed, Unclear, and Missing requirements along with live distribution metrics."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <>
                    {/* Header & Global Controls */}
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigateView('review')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-white cursor-pointer no-print"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          Back to Project Review
                        </button>
                        <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                          {analysisResult.projectTitle}
                        </h1>
                        <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
                          {analysisResult.summaryNote}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                        <CopyButton
                          text={formatFullReportAsText(analysisResult)}
                          label="Copy Full Report"
                          variant="primary"
                          theme="dark"
                          size="md"
                          onCopied={() => notify('Full report copied to clipboard.', 'success')}
                          onCopyError={() => notify('Could not copy automatically.', 'error')}
                        />
                        <button
                          type="button"
                          disabled={isAnalyzing}
                          onClick={() => void runAnalysis(analyzedSource || projectText)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Analyse Again
                        </button>
                        {confirmReset ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5">
                            <span className="text-xs font-medium text-rose-100">Clear?</span>
                            <button
                              type="button"
                              onClick={handleResetConfirmed}
                              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmReset(false)}
                              className="rounded-md px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmReset(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Dynamic Requirement Summary */}
                    <ResultsSummaryCard metrics={reqMetrics} />

                    {/* Expandable Original Message Reference */}
                    <div className="overflow-hidden rounded-2xl border border-slate-800 dark-card-soft">
                      <button
                        type="button"
                        onClick={() => setShowSource((prev) => !prev)}
                        aria-expanded={showSource}
                        className="flex w-full items-center justify-between px-6 py-3.5 text-left text-xs font-semibold text-slate-300 hover:bg-slate-900/60 cursor-pointer"
                      >
                        <span>Original client request used for this analysis</span>
                        {showSource ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                      <div className="accordion-panel" data-open={showSource}>
                        <div className="accordion-inner">
                          <div className="border-t border-slate-800 bg-[#080F20] px-6 py-4">
                            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                              {analyzedSource}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3 Intelligence Cards */}
                    <AnalysisView
                      result={analysisResult}
                      sourceText={analyzedSource}
                      initialFilter={analysisFilterPreset}
                      onUpdateCategory={updateCategory}
                      onResolveMissing={openResolveForItem}
                      onNotify={notify}
                    />

                    {/* Next Step Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700/70 dark-card px-6 py-5 no-print">
                      <p className="text-sm text-slate-300">
                        {analysisResult.missing.length > 0
                          ? `Next step: resolve ${analysisResult.missing.length} missing ${analysisResult.missing.length === 1 ? 'detail' : 'details'} or refine the project brief.`
                          : 'Next step: refine the generated document or check off deliverables.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {analysisResult.missing.length > 0 && (
                          <button
                            type="button"
                            onClick={() => navigateView('resolve')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer min-h-[40px]"
                          >
                            <Lightbulb className="h-4 w-4" aria-hidden="true" />
                            Resolve Missing ({analysisResult.missing.length})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => navigateView('brief')}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm cursor-pointer min-h-[40px] ${
                            analysisResult.missing.length > 0
                              ? 'border border-slate-700 bg-slate-800 font-medium text-slate-200 hover:bg-slate-700 hover:text-white'
                              : 'bg-gradient-to-r from-violet-600 to-blue-600 font-semibold text-white hover:from-violet-500 hover:to-blue-500'
                          }`}
                        >
                          <FileText className="h-4 w-4" aria-hidden="true" />
                          Open Brief Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateView('progress')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer min-h-[40px]"
                        >
                          <ListChecks className="h-4 w-4" aria-hidden="true" />
                          View Project Progress
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* PAGE 3B: SMART MISSING INFORMATION RESOLUTION */}
            {activeView === 'resolve' && (
              <div className="space-y-6 animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No missing requirements to resolve yet"
                    description="Analyse a client request first to identify missing project details and resolve them using guided questions, AI remedies, or contextual chat."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <ResolveView
                    result={analysisResult}
                    sourceText={analyzedSource}
                    initialSelectedItemId={pendingResolveItemId}
                    initialTab={pendingResolveTab}
                    resolutionRecords={resolutionRecords}
                    onClearInitialSelection={() => {
                      setPendingResolveItemId(null);
                      setPendingResolveTab(null);
                    }}
                    onApplyResolution={handleApplyResolution}
                    onSavePending={handleSavePending}
                    onUndoResolution={handleUndoResolution}
                    onOpenBriefEditor={() => navigateView('brief')}
                    onNotify={notify}
                  />
                )}
              </div>
            )}

            {/* PAGE 4: PROJECT BRIEF EDITOR (plus Client Questions tab) */}
            {activeView === 'brief' && (
              <div className="space-y-6 animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No project brief generated yet"
                    description="Analyse a client request to populate your editable online Project Brief document and prioritised follow-up questions."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
                      <div
                        role="tablist"
                        aria-label="Brief editor views"
                        className="inline-flex w-fit items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={briefTab === 'document'}
                          onClick={() => setBriefTab('document')}
                          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                            briefTab === 'document'
                              ? 'bg-slate-800 text-white ring-1 ring-white/10'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          Brief Document
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={briefTab === 'questions'}
                          onClick={() => setBriefTab('questions')}
                          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer tabular-nums ${
                            briefTab === 'questions'
                              ? 'bg-slate-800 text-white ring-1 ring-white/10'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Client Questions ({analysisResult.questions.length})
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <CopyButton
                          text={formatFullReportAsText(analysisResult)}
                          label="Copy Full Report"
                          variant="primary"
                          theme="dark"
                          size="md"
                          onCopied={() => notify('Full report copied to clipboard.', 'success')}
                          onCopyError={() => notify('Could not copy automatically.', 'error')}
                        />
                        <button
                          type="button"
                          onClick={() => navigateView('progress')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          Project Progress
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {briefTab === 'document' ? (
                      <BriefView
                        projectTitle={analysisResult.projectTitle}
                        brief={analysisResult.brief}
                        onUpdateTitle={updateTitle}
                        onUpdateBrief={updateBrief}
                        onNotify={notify}
                      />
                    ) : (
                      <QuestionsView
                        questions={analysisResult.questions}
                        onUpdateQuestions={updateQuestions}
                        onNotify={notify}
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {/* PAGE 5: DEDICATED DELIVERABLES CHECKLIST */}
            {activeView === 'deliverables' && (
              <div className="space-y-6 animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No deliverables checklist yet"
                    description="Analyse a client request to generate an actionable deliverables checklist with approval flags and live progress tracking."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-cyan-400">
                          Actionable Scope
                        </p>
                        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
                          Deliverables Checklist
                        </h1>
                        <p className="mt-1 text-sm text-slate-400">
                          Check off completed deliverables, add tasks, and keep unconfirmed client suggestions clearly flagged.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateView('progress')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                      >
                        Open Progress Tracker
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <ChecklistView
                      checklist={analysisResult.checklist}
                      onUpdateChecklist={updateChecklist}
                      onNotify={notify}
                    />
                  </>
                )}
              </div>
            )}

            {/* PAGE 6: DEDICATED CLIENT QUESTIONS */}
            {activeView === 'questions' && (
              <div className="space-y-6 animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No client questions generated yet"
                    description="Analyse a client request to create prioritised follow-up questions covering scope, budget, deadlines, and vague requirements."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-cyan-400">
                          Clarification Guide
                        </p>
                        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
                          Client Questions
                        </h1>
                        <p className="mt-1 text-sm text-slate-400">
                          Prioritised High, Medium, and Low questions ready to refine, add to, or copy directly into an email.
                        </p>
                      </div>
                      {analysisResult.missing.length > 0 && (
                        <button
                          type="button"
                          onClick={() => navigateView('resolve')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:from-violet-500 hover:to-cyan-500 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <Lightbulb className="h-4 w-4" aria-hidden="true" />
                          Resolve Missing ({analysisResult.missing.length})
                        </button>
                      )}
                    </div>
                    <QuestionsView
                      questions={analysisResult.questions}
                      onUpdateQuestions={updateQuestions}
                      onNotify={notify}
                    />
                  </>
                )}
              </div>
            )}

            {/* PAGE 7: PROGRESS TRACKER */}
            {activeView === 'progress' && (
              <div className="space-y-8 animate-view-in">
                {!analysisResult || !reqMetrics || !taskMetrics ? (
                  <EmptyWorkspaceState
                    title="No project progress to track yet"
                    description="Start a project review to track Requirement Completeness, Missing Info Resolution, and Deliverables Completion side by side."
                    onStartReview={() => startNewReview(false)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <p className="text-xs font-semibold tracking-wide text-cyan-400">
                          Execution &amp; Clarity Tracking
                        </p>
                        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
                          Project Progress Tracker
                        </h1>
                        <p className="mt-1 text-sm text-slate-400">
                          Brief clarity, missing-item resolution, and deliverable completion are tracked separately for honest reporting.
                        </p>
                      </div>
                      <CopyButton
                        text={formatFullReportAsText(analysisResult)}
                        label="Copy Full Report"
                        variant="secondary"
                        theme="dark"
                        size="md"
                        onCopied={() => notify('Full report copied to clipboard.', 'success')}
                        onCopyError={() => notify('Could not copy automatically.', 'error')}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                      {/* Metric 1: Requirement Completeness */}
                      <div className="rounded-2xl border border-emerald-500/30 dark-card p-5">
                        <p className="text-xs font-semibold text-emerald-300">
                          Requirement Clarity
                        </p>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <p className="font-mono text-3xl font-bold text-white tabular-nums">
                            {reqMetrics.confirmedPct}%
                          </p>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {reqMetrics.confirmed}/{reqMetrics.total}
                          </span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${reqMetrics.confirmedPct}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-400">
                          {reqMetrics.completenessLabel}
                        </p>
                      </div>

                      {/* Metric 2: Missing Info Resolution */}
                      <div className="rounded-2xl border border-cyan-500/30 dark-card p-5">
                        <p className="text-xs font-semibold text-cyan-300">
                          Missing Resolved
                        </p>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <p className="font-mono text-3xl font-bold text-white tabular-nums">
                            {resolutionPct}%
                          </p>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {appliedResolutions}/{missingBaseline}
                          </span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-300"
                            style={{ width: `${resolutionPct}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-400 tabular-nums">
                          {analysisResult.missing.length} remaining
                        </p>
                      </div>

                      {/* Metric 3: Task Completion */}
                      <div className="rounded-2xl border border-violet-500/30 dark-card p-5">
                        <p className="text-xs font-semibold text-violet-300">
                          Deliverables Done
                        </p>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <p className="font-mono text-3xl font-bold text-white tabular-nums">
                            {taskMetrics.completionPct}%
                          </p>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {taskMetrics.completed}/{taskMetrics.total}
                          </span>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-300"
                            style={{ width: `${taskMetrics.completionPct}%` }}
                          />
                        </div>
                        <p className="mt-2 text-xs text-slate-400 tabular-nums">
                          {taskMetrics.pending} pending
                        </p>
                      </div>

                      {/* Metric 4: Client Approval Status */}
                      <div className="rounded-2xl border border-amber-500/30 dark-card p-5">
                        <p className="text-xs font-semibold text-amber-300">
                          Needs Approval
                        </p>
                        <div className="mt-2 flex items-baseline justify-between gap-2">
                          <p className="font-mono text-3xl font-bold text-amber-200 tabular-nums">
                            {taskMetrics.approvalPending}
                          </p>
                          <span className="font-mono text-xs text-slate-400 tabular-nums">
                            {taskMetrics.confirmedTasks} confirmed
                          </span>
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-slate-400">
                          Flagged until client confirms.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => navigateView('resolve')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:from-violet-500 hover:to-cyan-500 cursor-pointer min-h-[38px]"
                      >
                        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        Open Resolve Missing
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateView('deliverables')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer min-h-[38px]"
                      >
                        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                        Dedicated Deliverables Page
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateView('questions')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer min-h-[38px]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Client Questions
                      </button>
                    </div>

                    <ChecklistView
                      checklist={analysisResult.checklist}
                      onUpdateChecklist={updateChecklist}
                      onNotify={notify}
                    />
                  </>
                )}
              </div>
            )}

            {/* PAGE 6: QUICK CHALLENGE MINI-GAME */}
            {activeView === 'challenge' && (
              <QuickChallengeView onStartReview={() => startNewReview(false)} />
            )}

            {/* PAGE 7: QUALITY & RELIABILITY */}
            {activeView === 'quality' && <QualityView />}

            {/* PAGE 8: ABOUT BRIEFREADY */}
            {activeView === 'about' && (
              <AboutView
                onStartReview={() => startNewReview(false)}
                onOpenChallenge={() => navigateView('challenge')}
              />
            )}
          </div>
        </main>

        <footer className="border-t border-slate-800/80 bg-[#070E1E] no-print">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm font-bold text-slate-200">BriefReady</span>
              <span aria-hidden="true">·</span>
              <span>AI Project Brief Review</span>
            </div>
            <p>Grounded strictly in the client&rsquo;s original wording. Review before sharing externally.</p>
          </div>
        </footer>
      </div>
        </>
      )}

      {/* Global Floating AI Help Assistant */}
      <FloatingHelpChat
        currentPage={activeView}
        analysisResult={analysisResult}
        sourceText={analyzedSource}
        resolutionRecords={resolutionRecords}
        isOpen={helpChatOpen}
        onOpenChange={setHelpChatOpen}
        onNavigateView={(view) => navigateView(view)}
      />
    </div>
  );
}
