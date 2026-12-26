import { useState, useRef, useEffect, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  KanbanSquare,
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
  ActivityEntry,
  ActivityType,
  AnalysisItem,
  AnalyzeApiResponse,
  BriefAnalysisResult,
  ChatMessage,
  ChecklistItem,
  ClientQuestion,
  GeneratedMessageRecord,
  ProjectBrief,
  ProjectTask,
  ResolutionMethod,
  ResolutionRecord,
  SmartSuggestion,
} from './types/brief';
import { SAMPLE_REQUESTS } from './data/samples';
import { formatFullReportAsText } from './utils/formatting';
import {
  calculateKanbanMetrics,
  calculateProjectHealth,
  calculateRequirementMetrics,
  calculateTaskMetrics,
  getTodayLocalIso,
  normalizeKeyText,
} from './utils/metrics';
import {
  MAX_SAVED_PROJECTS,
  buildReportFilename,
  createUniqueId,
  downloadTextFile,
  loadWorkspaceState,
  saveWorkspaceState,
  type StoredProjectRecord,
  type StoredSourceType,
} from './utils/storage';
import { Header, type AppView } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { OrbitalHome, type AnalysisFilterPreset } from './components/OrbitalHome';
import { OrbitHubView } from './components/OrbitHubView';
import { CopyButton } from './components/CopyButton';
import { LoadingSkeleton, type AnalysisPhase } from './components/LoadingSkeleton';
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
import { DashboardView } from './components/DashboardView';
import { SuggestionsView } from './components/SuggestionsView';
import { TasksKanbanView } from './components/TasksKanbanView';
import { MessageGeneratorView } from './components/MessageGeneratorView';

const MIN_CHARS = 15;
const MAX_CHARS = 40000;
const CLIENT_ANALYSIS_TIMEOUT_MS = 40000;
const CLIENT_ANALYSIS_TIMEOUT_SEC = Math.round(CLIENT_ANALYSIS_TIMEOUT_MS / 1000);

type InputSourceType = StoredSourceType;
type BriefPageTab = 'document' | 'questions';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

type SessionReviewRecord = StoredProjectRecord;

const VALID_VIEWS: AppView[] = [
  'home',
  'workspace',
  'resolution-center',
  'management',
  'dashboard',
  'suggestions',
  'tasks',
  'messages',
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
  const [initialWorkspace] = useState(() => loadWorkspaceState());
  const initialActiveProject = initialWorkspace?.activeReviewId
    ? initialWorkspace.projects.find((p) => p.id === initialWorkspace.activeReviewId) ?? null
    : null;

  const [activeView, setActiveView] = useState<AppView>(() => parseHashToView());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [draftId, setDraftId] = useState<string>(
    () => initialWorkspace?.draft.draftId || createUniqueId('draft')
  );
  const [sourceType, setSourceType] = useState<InputSourceType>(() =>
    initialActiveProject
      ? initialActiveProject.sourceType
      : initialWorkspace?.draft.sourceType || 'client_message'
  );
  const [projectText, setProjectText] = useState<string>(() =>
    initialActiveProject
      ? initialActiveProject.sourceText
      : initialWorkspace?.draft.projectText || ''
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState<AnalysisPhase>('validating');
  const [analysisElapsedSec, setAnalysisElapsedSec] = useState(0);

  const [activeReviewId, setActiveReviewId] = useState<string | null>(
    () => initialActiveProject?.id ?? null
  );
  const [analysisResult, setAnalysisResult] = useState<BriefAnalysisResult | null>(
    () => initialActiveProject?.result ?? null
  );
  const [analyzedSource, setAnalyzedSource] = useState<string>(
    () => initialActiveProject?.sourceText ?? ''
  );
  const [recentReviews, setRecentReviews] = useState<SessionReviewRecord[]>(
    () => initialWorkspace?.projects ?? []
  );
  const [resolutionRecords, setResolutionRecords] = useState<ResolutionRecord[]>(
    () => initialActiveProject?.resolutionRecords ?? []
  );
  const [suggestions, setSuggestions] = useState<SmartSuggestion[]>(
    () => initialActiveProject?.suggestions ?? []
  );
  const [tasks, setTasks] = useState<ProjectTask[]>(
    () => initialActiveProject?.tasks ?? []
  );
  const [messageHistory, setMessageHistory] = useState<GeneratedMessageRecord[]>(
    () => initialActiveProject?.messageHistory ?? []
  );
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>(
    () => initialActiveProject?.activityLog ?? []
  );
  const [aiHealthTips, setAiHealthTips] = useState<string[]>(
    () => initialActiveProject?.aiHealthTips ?? []
  );
  const [chatByProjectId, setChatByProjectId] = useState<Record<string, ChatMessage[]>>(
    () => initialWorkspace?.chatByProjectId ?? {}
  );
  const [pendingResolveItemId, setPendingResolveItemId] = useState<string | null>(null);
  const [pendingResolveTab, setPendingResolveTab] = useState<ResolutionTab | null>(null);
  const [analysisFilterPreset, setAnalysisFilterPreset] = useState<AnalysisFilterPreset>('all');
  const [helpChatOpen, setHelpChatOpen] = useState(false);

  const [briefTab, setBriefTab] = useState<BriefPageTab>('document');
  const [showSource, setShowSource] = useState(false);
  const [showSampleMenu, setShowSampleMenu] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const activeProjectKey = activeReviewId ?? draftId;
  const activeProjectKeyRef = useRef<string>(activeProjectKey);
  activeProjectKeyRef.current = activeProjectKey;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sampleMenuRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightAnalysisRef = useRef<boolean>(false);
  const didTimeoutRef = useRef<boolean>(false);
  const userCanceledRef = useRef<boolean>(false);
  const elapsedTimerRef = useRef<number | null>(null);
  const storageErrorShownRef = useRef<boolean>(false);

  const charCount = projectText.length;
  const wordCount = projectText.trim() ? projectText.trim().split(/\s+/).length : 0;

  // Persist saved projects, active project selection, unsaved draft, and per-project AI chats to localStorage.
  useEffect(() => {
    const draftState =
      activeReviewId === null
        ? { draftId, sourceType, projectText }
        : { draftId, sourceType: 'client_message' as InputSourceType, projectText: '' };

    const outcome = saveWorkspaceState({
      version: 1,
      activeReviewId,
      draft: draftState,
      projects: recentReviews,
      chatByProjectId,
    });

    if (!outcome.ok && !storageErrorShownRef.current) {
      storageErrorShownRef.current = true;
      notify(outcome.error, 'error');
    } else if (outcome.ok) {
      storageErrorShownRef.current = false;
    }
  }, [activeReviewId, draftId, sourceType, projectText, recentReviews, chatByProjectId]);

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
      if (elapsedTimerRef.current) window.clearInterval(elapsedTimerRef.current);
      userCanceledRef.current = true;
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

  function abortInFlightAnalysis() {
    userCanceledRef.current = true;
    didTimeoutRef.current = false;
    inFlightAnalysisRef.current = false;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (elapsedTimerRef.current) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    setIsAnalyzing(false);
    setAnalysisElapsedSec(0);
    setAnalysisPhase('validating');
  }

  function resetActiveWorkspace(toastMessage?: string) {
    abortInFlightAnalysis();

    // Clear ONLY current unsaved/active state. Previously saved projects and their chats stay intact.
    const nextDraftId = createUniqueId('draft');
    setDraftId(nextDraftId);
    activeProjectKeyRef.current = nextDraftId;

    setSourceType('client_message');
    setProjectText('');
    setInputError(null);
    setApiError(null);

    setActiveReviewId(null);
    setAnalysisResult(null);
    setAnalyzedSource('');

    setResolutionRecords([]);
    setSuggestions([]);
    setTasks([]);
    setMessageHistory([]);
    setActivityLog([]);
    setAiHealthTips([]);
    setPendingResolveItemId(null);
    setPendingResolveTab(null);
    setAnalysisFilterPreset('all');
    setBriefTab('document');
    setShowSource(false);
    setShowSampleMenu(false);
    setConfirmReset(false);
    setMobileMenuOpen(false);

    // Clean up any unsaved draft chat entries so new drafts start completely fresh.
    setChatByProjectId((prev) => {
      const next: Record<string, ChatMessage[]> = {};
      for (const [key, list] of Object.entries(prev)) {
        if (!key.startsWith('draft-')) next[key] = list;
      }
      return next;
    });

    navigateView('review');
    if (toastMessage) {
      notify(toastMessage, 'success');
    }
    window.setTimeout(() => textareaRef.current?.focus(), 180);
  }

  function startNewReview(clearDraft = false) {
    if (clearDraft) {
      resetActiveWorkspace('Fresh project workspace ready.');
      return;
    }
    navigateView('review');
    window.setTimeout(() => textareaRef.current?.focus(), 180);
  }

  function handleUpdateProjectChat(projectKey: string, nextMessages: ChatMessage[]) {
    setChatByProjectId((prev) => {
      if (nextMessages.length === 0) {
        if (!(projectKey in prev)) return prev;
        const copy = { ...prev };
        delete copy[projectKey];
        return copy;
      }
      return { ...prev, [projectKey]: nextMessages };
    });
  }

  function handleDownloadReport() {
    if (!analysisResult) return;
    const content = formatFullReportAsText(analysisResult, resolutionRecords, tasks);
    const filename = buildReportFilename(analysisResult.projectTitle);
    if (downloadTextFile(filename, content)) {
      notify('Full report downloaded as .txt.', 'success');
    } else {
      notify('Could not download report file in this browser.', 'error');
    }
  }

  interface ProjectExtrasPatch {
    suggestions?: SmartSuggestion[];
    tasks?: ProjectTask[];
    messageHistory?: GeneratedMessageRecord[];
    activityLog?: ActivityEntry[];
    aiHealthTips?: string[];
  }

  function makeActivity(type: ActivityType, message: string): ActivityEntry {
    return {
      id: createUniqueId('act'),
      type,
      message,
      timestamp: new Date().toISOString(),
    };
  }

  function syncActiveProjectExtras(patch: ProjectExtrasPatch) {
    const nowIso = new Date().toISOString();
    if (patch.suggestions !== undefined) setSuggestions(patch.suggestions);
    if (patch.tasks !== undefined) setTasks(patch.tasks);
    if (patch.messageHistory !== undefined) setMessageHistory(patch.messageHistory);
    if (patch.activityLog !== undefined) setActivityLog(patch.activityLog);
    if (patch.aiHealthTips !== undefined) setAiHealthTips(patch.aiHealthTips);
    if (activeReviewId) {
      setRecentReviews((prev) =>
        prev.map((rec) =>
          rec.id === activeReviewId
            ? {
                ...rec,
                updatedAt: nowIso,
                ...(patch.suggestions !== undefined ? { suggestions: patch.suggestions } : {}),
                ...(patch.tasks !== undefined ? { tasks: patch.tasks } : {}),
                ...(patch.messageHistory !== undefined
                  ? { messageHistory: patch.messageHistory }
                  : {}),
                ...(patch.activityLog !== undefined ? { activityLog: patch.activityLog } : {}),
                ...(patch.aiHealthTips !== undefined ? { aiHealthTips: patch.aiHealthTips } : {}),
              }
            : rec
        )
      );
    }
  }

  function syncActiveReviewResult(
    nextResult: BriefAnalysisResult,
    nextRecords?: ResolutionRecord[],
    extras?: ProjectExtrasPatch
  ) {
    const nowIso = new Date().toISOString();
    setAnalysisResult(nextResult);
    if (nextRecords !== undefined) {
      setResolutionRecords(nextRecords);
    }
    if (extras?.suggestions !== undefined) setSuggestions(extras.suggestions);
    if (extras?.tasks !== undefined) setTasks(extras.tasks);
    if (extras?.messageHistory !== undefined) setMessageHistory(extras.messageHistory);
    if (extras?.activityLog !== undefined) setActivityLog(extras.activityLog);
    if (extras?.aiHealthTips !== undefined) setAiHealthTips(extras.aiHealthTips);
    if (activeReviewId) {
      setRecentReviews((prev) =>
        prev.map((rec) =>
          rec.id === activeReviewId
            ? {
                ...rec,
                updatedAt: nowIso,
                result: nextResult,
                resolutionRecords:
                  nextRecords !== undefined ? nextRecords : rec.resolutionRecords,
                ...(extras?.suggestions !== undefined ? { suggestions: extras.suggestions } : {}),
                ...(extras?.tasks !== undefined ? { tasks: extras.tasks } : {}),
                ...(extras?.messageHistory !== undefined
                  ? { messageHistory: extras.messageHistory }
                  : {}),
                ...(extras?.activityLog !== undefined ? { activityLog: extras.activityLog } : {}),
                ...(extras?.aiHealthTips !== undefined
                  ? { aiHealthTips: extras.aiHealthTips }
                  : {}),
              }
            : rec
        )
      );
    }
  }

  function loadSample(sampleText: string, label: string) {
    abortInFlightAnalysis();
    const nextDraftId = createUniqueId('draft');
    setDraftId(nextDraftId);
    activeProjectKeyRef.current = nextDraftId;

    setActiveReviewId(null);
    setAnalysisResult(null);
    setAnalyzedSource('');
    setResolutionRecords([]);
    setSuggestions([]);
    setTasks([]);
    setMessageHistory([]);
    setActivityLog([]);
    setAiHealthTips([]);
    setPendingResolveItemId(null);
    setPendingResolveTab(null);
    setAnalysisFilterPreset('all');
    setBriefTab('document');
    setShowSource(false);
    setConfirmReset(false);
    setChatByProjectId((prev) => {
      const next: Record<string, ChatMessage[]> = {};
      for (const [key, list] of Object.entries(prev)) {
        if (!key.startsWith('draft-')) next[key] = list;
      }
      return next;
    });

    setProjectText(sampleText);
    setSourceType('client_message');
    setInputError(null);
    setApiError(null);
    setShowSampleMenu(false);
    navigateView('review');
    notify(`Loaded "${label}" sample request into a fresh draft.`, 'success');
    window.setTimeout(() => textareaRef.current?.focus(), 160);
  }

  function cancelAnalysis() {
    if (!inFlightAnalysisRef.current) return;
    userCanceledRef.current = true;
    didTimeoutRef.current = false;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightAnalysisRef.current = false;
    if (elapsedTimerRef.current) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    setIsAnalyzing(false);
    setAnalysisElapsedSec(0);
    setAnalysisPhase('validating');
    setApiError('Analysis was cancelled. Your project text is still preserved below.');
    notify('Analysis cancelled.', 'success');
  }

  function isValidAnalysisResult(value: unknown): value is BriefAnalysisResult {
    if (!value || typeof value !== 'object') return false;
    const r = value as Partial<BriefAnalysisResult>;
    return (
      Array.isArray(r.confirmed) &&
      Array.isArray(r.unclear) &&
      Array.isArray(r.missing) &&
      Array.isArray(r.checklist) &&
      Array.isArray(r.questions) &&
      Boolean(r.brief && typeof r.brief === 'object')
    );
  }

  async function runAnalysis(sourceOverride?: string) {
    // Synchronous guard prevents duplicate requests from rapid double-clicks or repeated Ctrl+Enter.
    if (inFlightAnalysisRef.current || isAnalyzing) return;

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

    const requestOriginKey = activeProjectKeyRef.current;
    const requestSourceType = sourceType;
    inFlightAnalysisRef.current = true;
    didTimeoutRef.current = false;
    userCanceledRef.current = false;
    setIsAnalyzing(true);
    setAnalysisPhase('validating');
    setAnalysisElapsedSec(0);
    setConfirmReset(false);

    const startedMs = Date.now();
    if (elapsedTimerRef.current) window.clearInterval(elapsedTimerRef.current);
    elapsedTimerRef.current = window.setInterval(() => {
      setAnalysisElapsedSec(Math.floor((Date.now() - startedMs) / 1000));
    }, 500);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeoutId = window.setTimeout(() => {
      didTimeoutRef.current = true;
      controller.abort();
    }, CLIENT_ANALYSIS_TIMEOUT_MS);

    try {
      const textWithContext =
        requestSourceType === 'project_notes'
          ? `[Source type: Discovery / Project Notes]\n\n${trimmed}`
          : trimmed;

      setAnalysisPhase('analyzing');

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectText: textWithContext }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (AnalyzeApiResponse & { error?: string })
        | null;

      // Discard response if cancelled or if the user switched/created another project mid-request.
      if (userCanceledRef.current || activeProjectKeyRef.current !== requestOriginKey) return;

      if (!response.ok || !payload?.result) {
        const message =
          payload?.error ||
          `Analysis failed (status ${response.status}). Your input is preserved—please click Retry Analysis.`;
        setApiError(message);
        navigateView('review');
        notify(message, 'error');
        return;
      }

      setAnalysisPhase('parsing');

      if (!isValidAnalysisResult(payload.result)) {
        const message =
          'The AI returned an incomplete response. Your input is preserved—please click Retry Analysis.';
        setApiError(message);
        navigateView('review');
        notify(message, 'error');
        return;
      }

      const nowIso = new Date().toISOString();
      const reviewId = createUniqueId('rev');
      const initialActivity: ActivityEntry[] = [
        {
          id: createUniqueId('act'),
          type: 'analysis',
          message: `Completed AI analysis (${payload.result.confirmed.length} confirmed, ${payload.result.unclear.length} unclear, ${payload.result.missing.length} missing).`,
          timestamp: nowIso,
        },
      ];
      const newRecord: SessionReviewRecord = {
        id: reviewId,
        analyzedAt: payload.analyzedAt || nowIso,
        updatedAt: nowIso,
        sourceType: requestSourceType,
        sourceText: trimmed,
        result: payload.result,
        resolutionRecords: [],
        suggestions: [],
        tasks: [],
        messageHistory: [],
        activityLog: initialActivity,
        aiHealthTips: [],
      };

      // Move ONLY this draft's conversation history to the newly saved project ID.
      if (requestOriginKey.startsWith('draft-')) {
        setChatByProjectId((prev) => {
          const draftChat = prev[requestOriginKey];
          if (!draftChat || draftChat.length === 0) return prev;
          const copy = { ...prev };
          delete copy[requestOriginKey];
          copy[reviewId] = draftChat;
          return copy;
        });
        setDraftId(createUniqueId('draft'));
      }

      activeProjectKeyRef.current = reviewId;
      setActiveReviewId(reviewId);
      setAnalysisResult(payload.result);
      setAnalyzedSource(trimmed);
      setProjectText(trimmed);
      setResolutionRecords([]);
      setSuggestions([]);
      setTasks([]);
      setMessageHistory([]);
      setActivityLog(initialActivity);
      setAiHealthTips([]);
      setPendingResolveItemId(null);
      setPendingResolveTab(null);
      setAnalysisFilterPreset('all');
      setRecentReviews((prev) => [newRecord, ...prev].slice(0, MAX_SAVED_PROJECTS));
      setShowSource(false);
      setBriefTab('document');
      notify('Analysis complete! Saved to your browser.', 'success');
      navigateView('results');
    } catch (err) {
      if (userCanceledRef.current || activeProjectKeyRef.current !== requestOriginKey) return;
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const message =
        isAbort && didTimeoutRef.current
          ? `The AI analysis timed out after ${CLIENT_ANALYSIS_TIMEOUT_SEC} seconds. Your input is preserved—please click Retry Analysis or shorten very long notes.`
          : 'Unable to reach the analysis service. Please check your connection and click Retry Analysis.';
      setApiError(message);
      navigateView('review');
      notify(message, 'error');
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        inFlightAnalysisRef.current = false;
        if (elapsedTimerRef.current) {
          window.clearInterval(elapsedTimerRef.current);
          elapsedTimerRef.current = null;
        }
        setIsAnalyzing(false);
        setAnalysisPhase('validating');
      }
    }
  }

  function handleResetConfirmed() {
    resetActiveWorkspace('Active project cleared. Saved projects were kept.');
  }

  function openRecentReview(record: SessionReviewRecord) {
    abortInFlightAnalysis();
    activeProjectKeyRef.current = record.id;
    setActiveReviewId(record.id);
    setSourceType(record.sourceType);
    setAnalysisResult(record.result);
    setAnalyzedSource(record.sourceText);
    setProjectText(record.sourceText);
    setResolutionRecords(record.resolutionRecords || []);
    setSuggestions(record.suggestions || []);
    setTasks(record.tasks || []);
    setMessageHistory(record.messageHistory || []);
    setActivityLog(record.activityLog || []);
    setAiHealthTips(record.aiHealthTips || []);
    setPendingResolveItemId(null);
    setPendingResolveTab(null);
    setAnalysisFilterPreset('all');
    setBriefTab('document');
    setInputError(null);
    setApiError(null);
    setShowSource(false);
    setShowSampleMenu(false);
    setConfirmReset(false);
    setMobileMenuOpen(false);
    navigateView('results');
  }

  function deleteRecentReview(id: string) {
    setRecentReviews((prev) => prev.filter((item) => item.id !== id));
    setChatByProjectId((prev) => {
      if (!(id in prev)) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    if (activeReviewId === id) {
      resetActiveWorkspace('Project deleted.');
      return;
    }
    notify('Saved project removed.', 'success');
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
    const nextLog = [makeActivity('brief', 'Updated Project Brief document.'), ...activityLog].slice(0, 40);
    syncActiveReviewResult({ ...analysisResult, brief }, undefined, { activityLog: nextLog });
  }

  function updateTitle(projectTitle: string) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, projectTitle });
  }

  function updateChecklist(checklist: ChecklistItem[]) {
    if (!analysisResult) return;
    const prevById = new Map(analysisResult.checklist.map((item) => [item.id, item]));
    const nextById = new Map(checklist.map((item) => [item.id, item]));
    const nowIso = new Date().toISOString();

    // Bidirectional sync: reflect checklist completions/re-opens on linked Kanban tasks.
    let tasksChanged = false;
    const nextTasks = tasks.map((task) => {
      if (!task.linkedChecklistId) return task;
      const nextItem = nextById.get(task.linkedChecklistId);
      if (!nextItem) {
        tasksChanged = true;
        return { ...task, linkedChecklistId: undefined };
      }
      const prevItem = prevById.get(task.linkedChecklistId);
      if (prevItem && prevItem.completed !== nextItem.completed) {
        if (nextItem.completed && task.status !== 'completed') {
          tasksChanged = true;
          return { ...task, status: 'completed' as const, updatedAt: nowIso };
        }
        if (!nextItem.completed && task.status === 'completed') {
          tasksChanged = true;
          return { ...task, status: 'todo' as const, updatedAt: nowIso };
        }
      }
      return task;
    });

    const completedChanged = checklist.some((item) => {
      const prev = prevById.get(item.id);
      return prev && prev.completed !== item.completed;
    });
    const nextLog = completedChanged
      ? [
          makeActivity('checklist', 'Updated Deliverables Checklist progress.'),
          ...activityLog,
        ].slice(0, 40)
      : activityLog;

    syncActiveReviewResult(
      { ...analysisResult, checklist },
      undefined,
      {
        ...(tasksChanged ? { tasks: nextTasks } : {}),
        ...(completedChanged ? { activityLog: nextLog } : {}),
      }
    );
  }

  function updateQuestions(questions: ClientQuestion[]) {
    if (!analysisResult) return;
    syncActiveReviewResult({ ...analysisResult, questions });
  }

  function handleUpdateTasks(nextTasks: ProjectTask[], activityMsg?: string) {
    if (!analysisResult) {
      syncActiveProjectExtras({
        tasks: nextTasks,
        ...(activityMsg
          ? { activityLog: [makeActivity('task', activityMsg), ...activityLog].slice(0, 40) }
          : {}),
      });
      return;
    }

    // Bidirectional sync: reflect Kanban moves to/from Completed on linked Checklist items.
    let checklistChanged = false;
    const statusByChecklistId = new Map<string, boolean>();
    for (const task of nextTasks) {
      if (task.linkedChecklistId) {
        statusByChecklistId.set(task.linkedChecklistId, task.status === 'completed');
      }
    }
    const nextChecklist = analysisResult.checklist.map((item) => {
      if (!statusByChecklistId.has(item.id)) return item;
      const shouldBeDone = statusByChecklistId.get(item.id) as boolean;
      if (item.completed !== shouldBeDone) {
        checklistChanged = true;
        return { ...item, completed: shouldBeDone };
      }
      return item;
    });

    const nextLog = activityMsg
      ? [makeActivity('task', activityMsg), ...activityLog].slice(0, 40)
      : activityLog;

    if (checklistChanged) {
      syncActiveReviewResult(
        { ...analysisResult, checklist: nextChecklist },
        undefined,
        { tasks: nextTasks, activityLog: nextLog }
      );
    } else {
      syncActiveProjectExtras({ tasks: nextTasks, activityLog: nextLog });
    }
  }

  function handleSyncChecklistToTasks() {
    if (!analysisResult) return;
    const nowIso = new Date().toISOString();
    const today = getTodayLocalIso();
    const linkedIds = new Set(
      tasks.map((t) => t.linkedChecklistId).filter((v): v is string => Boolean(v))
    );
    const unlinkedByNormTitle = new Map<string, number>();
    tasks.forEach((t, idx) => {
      if (!t.linkedChecklistId) {
        unlinkedByNormTitle.set(normalizeKeyText(t.title), idx);
      }
    });

    const updatedTasks = [...tasks];
    let createdCount = 0;
    let linkedCount = 0;

    for (const item of analysisResult.checklist) {
      if (linkedIds.has(item.id)) continue;
      const norm = normalizeKeyText(item.text);
      const existingIdx = unlinkedByNormTitle.get(norm);
      if (existingIdx !== undefined) {
        const existing = updatedTasks[existingIdx];
        updatedTasks[existingIdx] = {
          ...existing,
          linkedChecklistId: item.id,
          needsClientApproval: item.needsClientApproval,
          status: item.completed ? 'completed' : existing.status,
          updatedAt: nowIso,
        };
        linkedIds.add(item.id);
        unlinkedByNormTitle.delete(norm);
        linkedCount += 1;
        continue;
      }

      const due = new Date(`${today}T00:00:00`);
      due.setDate(due.getDate() + 10);
      const dueIso = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;

      updatedTasks.push({
        id: createUniqueId('task'),
        title: item.text,
        description: item.notes || (item.needsClientApproval ? 'Needs client confirmation before sign-off.' : 'Synced from Deliverables Checklist.'),
        priority: item.needsClientApproval ? 'medium' : 'high',
        status: item.completed ? 'completed' : 'todo',
        deadline: dueIso,
        source: 'checklist',
        linkedChecklistId: item.id,
        needsClientApproval: item.needsClientApproval,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      linkedIds.add(item.id);
      createdCount += 1;
    }

    if (createdCount === 0 && linkedCount === 0) {
      notify('All checklist deliverables are already synced to the Kanban board.', 'success');
      return;
    }

    const msg = `Synced checklist to Kanban (${createdCount} added${linkedCount > 0 ? `, ${linkedCount} linked` : ''}).`;
    syncActiveProjectExtras({
      tasks: updatedTasks,
      activityLog: [makeActivity('task', msg), ...activityLog].slice(0, 40),
    });
    notify(msg, 'success');
  }

  function handleToggleTaskComplete(taskId: string, completed: boolean) {
    const nowIso = new Date().toISOString();
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status: completed ? ('completed' as const) : ('todo' as const),
            updatedAt: nowIso,
          }
        : t
    );
    const msg = completed
      ? `Completed task: ${target.title}`
      : `Reopened task: ${target.title}`;
    handleUpdateTasks(nextTasks, msg);
  }

  function handleUpdateSuggestions(nextSuggestions: SmartSuggestion[]) {
    const prevRejected = suggestions.filter((s) => s.status === 'rejected').length;
    const nextRejected = nextSuggestions.filter((s) => s.status === 'rejected').length;
    const nextLog =
      nextRejected > prevRejected
        ? [makeActivity('suggestion', 'Rejected an AI smart suggestion.'), ...activityLog].slice(0, 40)
        : activityLog;
    syncActiveProjectExtras({ suggestions: nextSuggestions, activityLog: nextLog });
  }

  function handleAcceptSuggestion(suggestion: SmartSuggestion, saveAsConfirmed: boolean) {
    if (!analysisResult) return;
    const status: 'confirmed' | 'unclear' = saveAsConfirmed ? 'confirmed' : 'unclear';
    const selectedOption =
      suggestion.options[suggestion.selectedOptionIndex] ?? suggestion.options[0];
    const resolvedTitle = (
      suggestion.editedTitle.trim() ||
      selectedOption?.label ||
      suggestion.title
    ).trim();
    const resolvedDetail = (
      suggestion.editedDetail.trim() ||
      selectedOption?.detail ||
      suggestion.rationale
    ).trim();
    const rawBriefLine = (
      suggestion.editedBriefLine.trim() ||
      selectedOption?.briefLine ||
      `${resolvedTitle}: ${resolvedDetail}`
    ).trim();
    const suffix = saveAsConfirmed
      ? '(Added via Smart Suggestion — client approved)'
      : '(Added via Smart Suggestion — awaiting client confirmation)';
    const taggedBriefLine = `${rawBriefLine} ${suffix}`;

    const nowIso = new Date().toISOString();
    const targetNorm = normalizeKeyText(suggestion.targetTitle);

    let matchedOriginal: AnalysisItem | undefined;
    let nextMissing = analysisResult.missing;
    let nextUnclear = analysisResult.unclear;
    let nextConfirmed = analysisResult.confirmed;

    if (suggestion.targetCategory === 'missing') {
      matchedOriginal = analysisResult.missing.find(
        (item) => item.id === suggestion.targetId || normalizeKeyText(item.title) === targetNorm
      );
      if (matchedOriginal) {
        nextMissing = analysisResult.missing.filter((item) => item.id !== matchedOriginal!.id);
      }
    } else if (suggestion.targetCategory === 'unclear') {
      matchedOriginal = analysisResult.unclear.find(
        (item) => item.id === suggestion.targetId || normalizeKeyText(item.title) === targetNorm
      );
      if (matchedOriginal) {
        nextUnclear = analysisResult.unclear.filter((item) => item.id !== matchedOriginal!.id);
      }
    }

    const createdItemId = createUniqueId('sug-item');
    const resolvedItem: AnalysisItem = {
      id: createdItemId,
      title: resolvedTitle,
      detail: resolvedDetail,
      quote: matchedOriginal?.quote || '',
      source: 'resolution',
      resolutionNote: saveAsConfirmed
        ? 'Accepted from AI Smart Suggestions (client approved).'
        : 'Accepted from AI Smart Suggestions (awaiting client confirmation).',
    };

    if (status === 'confirmed') {
      nextConfirmed = [...nextConfirmed, resolvedItem];
    } else {
      nextUnclear = [...nextUnclear, resolvedItem];
    }

    // Update Project Brief conservatively and remove matching missingInformation line when applicable.
    let removedBriefMissingLine: string | undefined;
    const nextBriefMissing = [...analysisResult.brief.missingInformation];
    if (suggestion.targetCategory === 'missing') {
      const needle = (matchedOriginal?.title || suggestion.targetTitle).toLowerCase().trim();
      const tokens = needle.split(/\s+/).filter((t) => t.length > 3);
      const matchIdx = nextBriefMissing.findIndex((line) => {
        const lower = line.toLowerCase();
        if (needle && lower.includes(needle)) return true;
        return tokens.length >= 2 && tokens.filter((t) => lower.includes(t)).length >= 2;
      });
      if (matchIdx !== -1) {
        removedBriefMissingLine = nextBriefMissing[matchIdx];
        nextBriefMissing.splice(matchIdx, 1);
      }
    }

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
      unclear: nextUnclear,
      confirmed: nextConfirmed,
      brief: nextBrief,
    };

    const originalSnapshot: AnalysisItem = matchedOriginal ?? {
      id: suggestion.targetId || createUniqueId('sug-orig'),
      title: suggestion.targetTitle || suggestion.title,
      detail: suggestion.rationale,
      quote: '',
    };

    const record: ResolutionRecord = {
      id: createUniqueId('rec'),
      originalMissingItem: originalSnapshot,
      method: 'remedy',
      state: 'applied',
      appliedStatus: status,
      createdItemId,
      updatedTitle: resolvedTitle,
      updatedDetail: resolvedDetail,
      userAnswerSummary: saveAsConfirmed
        ? `Accepted AI Smart Suggestion (${resolvedTitle}) — marked client approved.`
        : `Accepted AI Smart Suggestion (${resolvedTitle}) — awaiting client confirmation.`,
      resolvedAt: nowIso,
      removedBriefMissingLine,
      addedBriefLine: taggedBriefLine,
    };

    const nextRecords = [
      record,
      ...resolutionRecords.filter(
        (r) => !(r.state === 'pending' && r.originalMissingItem.id === originalSnapshot.id)
      ),
    ];

    const nextSuggestions = suggestions.map((s) =>
      s.id === suggestion.id
        ? { ...s, status: 'accepted' as const, decidedAt: nowIso }
        : s
    );

    const nextLog = [
      makeActivity(
        'suggestion',
        `Accepted suggestion "${resolvedTitle}" (${saveAsConfirmed ? 'client approved' : 'awaiting approval'}).`
      ),
      ...activityLog,
    ].slice(0, 40);

    syncActiveReviewResult(nextResult, nextRecords, {
      suggestions: nextSuggestions,
      activityLog: nextLog,
    });
    notify(
      saveAsConfirmed
        ? 'Suggestion accepted as Confirmed and added to Project Brief.'
        : 'Suggestion saved as Unclear (awaiting client confirmation) and added to Project Brief.',
      'success'
    );
  }

  function handleSaveMessage(entry: GeneratedMessageRecord) {
    const nextHistory = [entry, ...messageHistory].slice(0, 30);
    const nextLog = [
      makeActivity('message', `Drafted ${entry.tone} client message: "${entry.subject}".`),
      ...activityLog,
    ].slice(0, 40);
    syncActiveProjectExtras({ messageHistory: nextHistory, activityLog: nextLog });
  }

  function handleDeleteMessage(id: string) {
    syncActiveProjectExtras({
      messageHistory: messageHistory.filter((item) => item.id !== id),
    });
    notify('Saved message draft removed.', 'success');
  }

  function handleSaveAiHealthTips(tips: string[]) {
    syncActiveProjectExtras({
      aiHealthTips: tips,
      activityLog: [
        makeActivity('analysis', 'Refreshed AI project health recommendations.'),
        ...activityLog,
      ].slice(0, 40),
    });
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
  const kanbanMetrics = calculateKanbanMetrics(tasks);
  const healthReport = analysisResult ? calculateProjectHealth(analysisResult, tasks) : null;
  const pendingSuggestionsCount = suggestions.filter((s) => s.status === 'pending').length;
  const openKanbanTasksCount =
    kanbanMetrics.todo + kanbanMetrics.inProgress + kanbanMetrics.review;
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
            onNewProject={() => startNewReview(true)}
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
            healthScore={healthReport?.score}
            pendingSuggestions={pendingSuggestionsCount}
            openTasksCount={openKanbanTasksCount}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onSelectView={(view) =>
              view === 'review' ? startNewReview(true) : navigateView(view)
            }
          />

          <div className="flex min-h-screen flex-col lg:pl-64">
        <Header
          activeView={activeView}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateView={navigateView}
          onNewReview={() => startNewReview(true)}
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
                onNewProject={() => startNewReview(true)}
                onTrySample={() =>
                  loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                }
                onOpenHelpChat={() => setHelpChatOpen(true)}
              />
            )}

            {/* FEATURE 2 & 5: INTERACTIVE AI DASHBOARD */}
            {activeView === 'dashboard' && (
              <div className="animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No project dashboard data yet"
                    description="Analyse a client request to unlock your live AI Project Health Score, requirement charts, Kanban task breakdown, and activity feed."
                    onStartReview={() => startNewReview(true)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <DashboardView
                    key={`dashboard-${activeProjectKey}`}
                    result={analysisResult}
                    tasks={tasks}
                    suggestions={suggestions}
                    resolutionRecords={resolutionRecords}
                    activityLog={activityLog}
                    aiHealthTips={aiHealthTips}
                    onSaveAiHealthTips={handleSaveAiHealthTips}
                    onNavigateView={navigateView}
                    onNotify={notify}
                  />
                )}
              </div>
            )}

            {/* FEATURE 1: AI SMART SUGGESTIONS */}
            {activeView === 'suggestions' && (
              <div className="animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No smart suggestions yet"
                    description="Analyse a client request first so BriefReady can generate tailored solutions for your unclear and missing requirements."
                    onStartReview={() => startNewReview(true)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <SuggestionsView
                    key={`suggestions-${activeProjectKey}`}
                    result={analysisResult}
                    sourceText={analyzedSource}
                    suggestions={suggestions}
                    resolutionRecords={resolutionRecords}
                    onUpdateSuggestions={handleUpdateSuggestions}
                    onAcceptSuggestion={handleAcceptSuggestion}
                    onOpenBriefEditor={() => navigateView('brief')}
                    onNotify={notify}
                  />
                )}
              </div>
            )}

            {/* FEATURE 3: AI AUTO TASK GENERATION & KANBAN BOARD */}
            {activeView === 'tasks' && (
              <div className="animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No project tasks yet"
                    description="Analyse a client request to automatically generate actionable Kanban tasks or sync your Deliverables Checklist."
                    onStartReview={() => startNewReview(true)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <TasksKanbanView
                    key={`tasks-${activeProjectKey}`}
                    result={analysisResult}
                    tasks={tasks}
                    onUpdateTasks={handleUpdateTasks}
                    onSyncChecklist={handleSyncChecklistToTasks}
                    onToggleTaskComplete={handleToggleTaskComplete}
                    onNotify={notify}
                  />
                )}
              </div>
            )}

            {/* FEATURE 4: SMART CLIENT MESSAGE GENERATOR */}
            {activeView === 'messages' && (
              <div className="animate-view-in">
                {!analysisResult ? (
                  <EmptyWorkspaceState
                    title="No client messages to draft yet"
                    description="Analyse a client request first so BriefReady can draft context-aware emails for missing info, approvals, or progress updates."
                    onStartReview={() => startNewReview(true)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <MessageGeneratorView
                    key={`messages-${activeProjectKey}`}
                    result={analysisResult}
                    tasks={tasks}
                    messageHistory={messageHistory}
                    onSaveMessage={handleSaveMessage}
                    onDeleteMessage={handleDeleteMessage}
                    onNotify={notify}
                  />
                )}
              </div>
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
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-rose-500/25 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500/35 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          Retry Analysis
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

                {isAnalyzing && (
                  <LoadingSkeleton
                    phase={analysisPhase}
                    elapsedSec={analysisElapsedSec}
                    timeoutSec={CLIENT_ANALYSIS_TIMEOUT_SEC}
                    onCancel={cancelAnalysis}
                  />
                )}

                {/* Saved Projects (Persisted in localStorage) */}
                {!isAnalyzing && recentReviews.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-violet-400" aria-hidden="true" />
                        <h2 className="font-display text-base font-bold text-white">
                          Saved Projects ({recentReviews.length})
                        </h2>
                        <span className="text-[11px] text-slate-400">
                          Saved in this browser
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const removedIds = new Set(recentReviews.map((r) => r.id));
                          setRecentReviews([]);
                          setChatByProjectId((prev) => {
                            const copy: Record<string, ChatMessage[]> = {};
                            for (const [k, v] of Object.entries(prev)) {
                              if (!removedIds.has(k)) copy[k] = v;
                            }
                            return copy;
                          });
                          if (activeReviewId && removedIds.has(activeReviewId)) {
                            resetActiveWorkspace('All saved projects cleared.');
                          } else {
                            notify('All saved projects cleared.', 'success');
                          }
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
                        const isActiveProject = record.id === activeReviewId;
                        return (
                          <div
                            key={record.id}
                            className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                              isActiveProject
                                ? 'border-cyan-400/50 bg-cyan-500/[0.06]'
                                : 'border-slate-700/70 dark-card-soft'
                            }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="font-display text-base font-bold text-white">
                                    {record.result.projectTitle}
                                  </h3>
                                  {isActiveProject && (
                                    <span className="mt-1 inline-block text-[11px] font-semibold text-cyan-300">
                                      Currently open
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => deleteRecentReview(record.id)}
                                  aria-label={`Remove ${record.result.projectTitle}`}
                                  className="rounded-md p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer shrink-0"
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
                              {isActiveProject ? 'View Results' : 'Open Results'}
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
                    onStartReview={() => startNewReview(true)}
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
                          text={formatFullReportAsText(analysisResult, resolutionRecords, tasks)}
                          label="Copy Full Report"
                          variant="primary"
                          theme="dark"
                          size="md"
                          onCopied={() => notify('Full report copied to clipboard.', 'success')}
                          onCopyError={() => notify('Could not copy automatically.', 'error')}
                        />
                        <button
                          type="button"
                          onClick={handleDownloadReport}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Export .txt
                        </button>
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
                      key={`analysis-${activeProjectKey}`}
                      result={analysisResult}
                      sourceText={analyzedSource}
                      initialFilter={analysisFilterPreset}
                      onUpdateCategory={updateCategory}
                      onResolveMissing={openResolveForItem}
                      onNotify={notify}
                    />

                    {/* Deliverables Checklist (always generated and visible on Results) */}
                    <ChecklistView
                      key={`results-checklist-${activeProjectKey}`}
                      checklist={analysisResult.checklist}
                      onUpdateChecklist={updateChecklist}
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
                    onStartReview={() => startNewReview(true)}
                    onTrySample={() =>
                      loadSample(SAMPLE_REQUESTS[0].text, SAMPLE_REQUESTS[0].label)
                    }
                  />
                ) : (
                  <ResolveView
                    key={`resolve-${activeProjectKey}`}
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
                    onStartReview={() => startNewReview(true)}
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
                          text={formatFullReportAsText(analysisResult, resolutionRecords, tasks)}
                          label="Copy Full Report"
                          variant="primary"
                          theme="dark"
                          size="md"
                          onCopied={() => notify('Full report copied to clipboard.', 'success')}
                          onCopyError={() => notify('Could not copy automatically.', 'error')}
                        />
                        <button
                          type="button"
                          onClick={handleDownloadReport}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Export .txt
                        </button>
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
                        key={`brief-${activeProjectKey}`}
                        projectTitle={analysisResult.projectTitle}
                        brief={analysisResult.brief}
                        onUpdateTitle={updateTitle}
                        onUpdateBrief={updateBrief}
                        onNotify={notify}
                      />
                    ) : (
                      <QuestionsView
                        key={`brief-questions-${activeProjectKey}`}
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
                    onStartReview={() => startNewReview(true)}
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
                      key={`deliverables-checklist-${activeProjectKey}`}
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
                    onStartReview={() => startNewReview(true)}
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
                      key={`questions-${activeProjectKey}`}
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
                    onStartReview={() => startNewReview(true)}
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
                      <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
                        <CopyButton
                          text={formatFullReportAsText(analysisResult, resolutionRecords, tasks)}
                          label="Copy Full Report"
                          variant="secondary"
                          theme="dark"
                          size="md"
                          onCopied={() => notify('Full report copied to clipboard.', 'success')}
                          onCopyError={() => notify('Could not copy automatically.', 'error')}
                        />
                        <button
                          type="button"
                          onClick={handleDownloadReport}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Export .txt
                        </button>
                      </div>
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
                      <button
                        type="button"
                        onClick={() => navigateView('tasks')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer min-h-[38px]"
                      >
                        <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        Tasks &amp; Kanban ({kanbanMetrics.completed}/{kanbanMetrics.total})
                      </button>
                      {healthReport && (
                        <button
                          type="button"
                          onClick={() => navigateView('dashboard')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 hover:text-white cursor-pointer min-h-[38px]"
                        >
                          AI Health: {healthReport.score}/100 ({healthReport.status})
                        </button>
                      )}
                    </div>

                    <ChecklistView
                      key={`progress-checklist-${activeProjectKey}`}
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
              <QuickChallengeView onStartReview={() => startNewReview(true)} />
            )}

            {/* PAGE 7: QUALITY & RELIABILITY */}
            {activeView === 'quality' && <QualityView />}

            {/* PAGE 8: ABOUT BRIEFREADY */}
            {activeView === 'about' && (
              <AboutView
                onStartReview={() => startNewReview(true)}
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

      {/* Global Floating AI Help Assistant (strictly isolated per projectKey) */}
      <FloatingHelpChat
        projectKey={activeProjectKey}
        messages={chatByProjectId[activeProjectKey] ?? []}
        onUpdateMessages={handleUpdateProjectChat}
        currentPage={activeView}
        analysisResult={analysisResult}
        sourceText={analyzedSource}
        resolutionRecords={resolutionRecords}
        tasks={tasks}
        suggestions={suggestions}
        isOpen={helpChatOpen}
        onOpenChange={setHelpChatOpen}
        onNavigateView={(view) => navigateView(view)}
      />
    </div>
  );
}
