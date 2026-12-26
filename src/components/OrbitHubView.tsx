import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gamepad2,
  HelpCircle,
  KanbanSquare,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Mail,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import type { BriefAnalysisResult } from '../types/brief';
import type { AppView } from './Header';
import type { AnalysisFilterPreset } from './OrbitalHome';
import type { ResolutionTab } from './ResolveView';

export type HubKind = 'workspace' | 'resolution-center' | 'management';

interface OrbitHubViewProps {
  hub: HubKind;
  analysisResult: BriefAnalysisResult | null;
  checklistCompleted: number;
  checklistTotal: number;
  appliedResolutions: number;
  onNavigateView: (
    view: AppView,
    options?: {
      analysisFilter?: AnalysisFilterPreset;
      resolveTab?: ResolutionTab;
    }
  ) => void;
  onNewProject: () => void;
  onTrySample: () => void;
  onOpenHelpChat: () => void;
}

interface HubItem {
  id: string;
  title: string;
  description: string;
  cta: string;
  metric?: string;
  accent: string;
  iconBg: string;
  borderHover: string;
  Icon: typeof Sparkles;
  onSelect: () => void;
}

export function OrbitHubView({
  hub,
  analysisResult,
  checklistCompleted,
  checklistTotal,
  appliedResolutions,
  onNavigateView,
  onNewProject,
  onTrySample,
  onOpenHelpChat,
}: OrbitHubViewProps) {
  const confirmedCount = analysisResult?.confirmed.length ?? 0;
  const unclearCount = analysisResult?.unclear.length ?? 0;
  const missingCount = analysisResult?.missing.length ?? 0;
  const totalReqs = confirmedCount + unclearCount + missingCount;
  const questionsCount = analysisResult?.questions.length ?? 0;
  const taskPct =
    checklistTotal > 0 ? Math.round((checklistCompleted / checklistTotal) * 100) : 0;

  let eyebrow = '';
  let title = '';
  let subtitle = '';
  let accentGrad = '';
  let items: HubItem[] = [];

  if (hub === 'workspace') {
    eyebrow = 'Orbit 1 · Project Workspace';
    title = 'Project Workspace';
    subtitle =
      'Start a new client request review or jump straight into your structured AI requirement breakdown.';
    accentGrad = 'from-violet-400 via-indigo-300 to-cyan-300';
    items = [
      {
        id: 'new-project',
        title: 'New Project',
        description:
          'Paste a client email, message, or discovery notes to run a real Gemini AI project brief review.',
        cta: 'Start Review',
        metric: analysisResult ? 'Active draft loaded' : 'Ready',
        accent: 'text-violet-300',
        iconBg: 'bg-violet-500/15 text-violet-300 ring-violet-400/35',
        borderHover: 'hover:border-violet-400/60',
        Icon: Sparkles,
        onSelect: onNewProject,
      },
      {
        id: 'ai-analysis',
        title: 'AI Requirement Analysis',
        description:
          'Inspect the complete breakdown of extracted requirements alongside original client quotes.',
        cta: 'Open Analysis',
        metric: analysisResult ? `${totalReqs} items` : 'No review yet',
        accent: 'text-cyan-300',
        iconBg: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/35',
        borderHover: 'hover:border-cyan-400/60',
        Icon: BarChart3,
        onSelect: () => onNavigateView('results', { analysisFilter: 'all' }),
      },
      {
        id: 'confirmed',
        title: 'Confirmed Requirements',
        description:
          'Review every scope point explicitly stated by the client with direct source evidence.',
        cta: 'View Confirmed',
        metric: analysisResult ? `${confirmedCount} confirmed` : '0 confirmed',
        accent: 'text-emerald-300',
        iconBg: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35',
        borderHover: 'hover:border-emerald-400/60',
        Icon: CheckCircle2,
        onSelect: () => onNavigateView('results', { analysisFilter: 'confirmed' }),
      },
      {
        id: 'unclear',
        title: 'Unclear Requirements',
        description:
          'Catch vague wording, loose goals, and ambiguous expectations before development starts.',
        cta: 'View Unclear',
        metric: analysisResult ? `${unclearCount} unclear` : '0 unclear',
        accent: 'text-amber-300',
        iconBg: 'bg-amber-500/15 text-amber-300 ring-amber-400/35',
        borderHover: 'hover:border-amber-400/60',
        Icon: AlertTriangle,
        onSelect: () => onNavigateView('results', { analysisFilter: 'unclear' }),
      },
      {
        id: 'missing',
        title: 'Missing Information',
        description:
          'Spot essential missing details such as budget, deadlines, roles, integrations, or acceptance criteria.',
        cta: 'View Missing',
        metric: analysisResult ? `${missingCount} missing` : '0 missing',
        accent: 'text-rose-300',
        iconBg: 'bg-rose-500/15 text-rose-300 ring-rose-400/35',
        borderHover: 'hover:border-rose-400/60',
        Icon: HelpCircle,
        onSelect: () => onNavigateView('results', { analysisFilter: 'missing' }),
      },
    ];
  } else if (hub === 'resolution-center') {
    eyebrow = 'Orbit 2 · Resolution Center';
    title = 'Resolution Center';
    subtitle =
      'Turn every gap into clear decisions using guided questions, practical AI remedies, and ready-to-send client follow-ups.';
    accentGrad = 'from-cyan-300 via-sky-300 to-violet-300';
    items = [
      {
        id: 'guided-questions',
        title: 'Guided Questions',
        description:
          'Walk through three tailored questions one at a time with smart answer options to clarify each missing item.',
        cta: 'Launch Guided Q&A',
        metric: analysisResult ? `${missingCount} open gaps` : 'Needs analysis',
        accent: 'text-blue-300',
        iconBg: 'bg-blue-500/15 text-blue-300 ring-blue-400/35',
        borderHover: 'hover:border-blue-400/60',
        Icon: ListChecks,
        onSelect: () => onNavigateView('resolve', { resolveTab: 'guided' }),
      },
      {
        id: 'ai-remedies',
        title: 'AI Suggested Remedies',
        description:
          'Get concrete, real-world recommendations and default options for resolving vague or incomplete requirements.',
        cta: 'Open Remedies',
        metric: analysisResult ? `${appliedResolutions} resolved` : 'Ready on demand',
        accent: 'text-violet-300',
        iconBg: 'bg-violet-500/15 text-violet-300 ring-violet-400/35',
        borderHover: 'hover:border-violet-400/60',
        Icon: Wand2,
        onSelect: () => onNavigateView('resolve', { resolveTab: 'remedy' }),
      },
      {
        id: 'resolve-missing',
        title: 'Missing Information Resolution',
        description:
          'Open the full resolution hub with contextual AI chat, pending approvals, apply-to-brief sync, and undo support.',
        cta: 'Open Resolution Hub',
        metric: analysisResult ? `${missingCount} remaining` : '0 remaining',
        accent: 'text-cyan-300',
        iconBg: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/35',
        borderHover: 'hover:border-cyan-400/60',
        Icon: Lightbulb,
        onSelect: () => onNavigateView('resolve'),
      },
      {
        id: 'smart-suggestions',
        title: 'AI Smart Suggestions',
        description:
          'Review multiple AI-proposed solutions for every missing or unclear requirement—accept, edit, or reject to update your brief.',
        cta: 'Open Suggestions',
        metric: analysisResult ? `${missingCount + unclearCount} gaps` : 'Needs analysis',
        accent: 'text-emerald-300',
        iconBg: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35',
        borderHover: 'hover:border-emerald-400/60',
        Icon: Sparkles,
        onSelect: () => onNavigateView('suggestions'),
      },
      {
        id: 'client-messages',
        title: 'Smart Client Messages',
        description:
          'Generate editable emails for missing info, approvals, clarifications, or progress updates in friendly, professional, or formal tones.',
        cta: 'Draft Message',
        metric: 'Manual send only',
        accent: 'text-cyan-300',
        iconBg: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/35',
        borderHover: 'hover:border-cyan-400/60',
        Icon: Mail,
        onSelect: () => onNavigateView('messages'),
      },
      {
        id: 'client-questions',
        title: 'Client Questions',
        description:
          'Review prioritised High, Medium, and Low clarification questions you can edit or copy into an email immediately.',
        cta: 'Open Questions',
        metric: analysisResult ? `${questionsCount} questions` : '0 questions',
        accent: 'text-indigo-300',
        iconBg: 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/35',
        borderHover: 'hover:border-indigo-400/60',
        Icon: MessageSquare,
        onSelect: () => onNavigateView('questions'),
      },
    ];
  } else {
    eyebrow = 'Orbit 3 · Project Management';
    title = 'Project Management';
    subtitle =
      'Refine the final project brief document, track deliverables and progress, audit quality standards, and sharpen your review skills.';
    accentGrad = 'from-blue-300 via-cyan-300 to-emerald-300';
    items = [
      {
        id: 'ai-dashboard',
        title: 'Interactive AI Dashboard',
        description:
          'View your 0–100 Project Health Score, interactive requirement & task charts, alerts, AI tips, and recent activity.',
        cta: 'Open Dashboard',
        metric: analysisResult ? `${totalReqs} requirements` : 'No review yet',
        accent: 'text-cyan-300',
        iconBg: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/35',
        borderHover: 'hover:border-cyan-400/60',
        Icon: LayoutDashboard,
        onSelect: () => onNavigateView('dashboard'),
      },
      {
        id: 'tasks-kanban',
        title: 'Tasks & Kanban Board',
        description:
          'Auto-generate tasks from confirmed requirements, drag cards across 4 columns, track overdue deadlines, and sync your checklist.',
        cta: 'Open Kanban',
        metric: analysisResult ? `${checklistCompleted}/${checklistTotal} checklist` : '0 tasks',
        accent: 'text-violet-300',
        iconBg: 'bg-violet-500/15 text-violet-300 ring-violet-400/35',
        borderHover: 'hover:border-violet-400/60',
        Icon: KanbanSquare,
        onSelect: () => onNavigateView('tasks'),
      },
      {
        id: 'brief-editor',
        title: 'Project Brief Editor',
        description:
          'Edit, format, copy, or print a clean structured project brief grounded strictly in the client’s wording.',
        cta: 'Open Brief Editor',
        metric: analysisResult ? analysisResult.projectTitle : 'No brief yet',
        accent: 'text-blue-300',
        iconBg: 'bg-blue-500/15 text-blue-300 ring-blue-400/35',
        borderHover: 'hover:border-blue-400/60',
        Icon: FileText,
        onSelect: () => onNavigateView('brief'),
      },
      {
        id: 'deliverables',
        title: 'Deliverables Checklist',
        description:
          'Check off actionable tasks, add custom items, and keep unconfirmed client suggestions clearly flagged.',
        cta: 'Open Checklist',
        metric: analysisResult ? `${checklistCompleted}/${checklistTotal} done` : '0 tasks',
        accent: 'text-emerald-300',
        iconBg: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/35',
        borderHover: 'hover:border-emerald-400/60',
        Icon: ClipboardCheck,
        onSelect: () => onNavigateView('deliverables'),
      },
      {
        id: 'progress',
        title: 'Progress Tracker',
        description:
          'Monitor Requirement Clarity, Missing Info Resolution, Deliverables Done, and pending approvals side by side.',
        cta: 'Open Progress',
        metric: analysisResult ? `${taskPct}% complete` : '0% complete',
        accent: 'text-cyan-300',
        iconBg: 'bg-cyan-500/15 text-cyan-300 ring-cyan-400/35',
        borderHover: 'hover:border-cyan-400/60',
        Icon: TrendingUp,
        onSelect: () => onNavigateView('progress'),
      },
      {
        id: 'quality',
        title: 'Quality & Reliability',
        description:
          'Inspect BriefReady’s nine engineering standards covering UX, security, accuracy, efficiency, and testing.',
        cta: 'View Standards',
        metric: '9 standards',
        accent: 'text-indigo-300',
        iconBg: 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/35',
        borderHover: 'hover:border-indigo-400/60',
        Icon: ShieldCheck,
        onSelect: () => onNavigateView('quality'),
      },
      {
        id: 'challenge',
        title: 'Quick Challenge',
        description:
          'Test your ability to spot vague phrases, hidden scope creep, and missing requirements in realistic client messages.',
        cta: 'Play Challenge',
        metric: 'Interactive',
        accent: 'text-violet-300',
        iconBg: 'bg-violet-500/15 text-violet-300 ring-violet-400/35',
        borderHover: 'hover:border-violet-400/60',
        Icon: Gamepad2,
        onSelect: () => onNavigateView('challenge'),
      },
    ];
  }

  return (
    <div className="space-y-8 animate-view-in">
      <div className="relative overflow-hidden rounded-3xl border border-slate-700/70 dark-card px-6 py-7 sm:px-8 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-br from-violet-600/20 via-cyan-500/15 to-transparent blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-cyan-300/90">
              {eyebrow}
            </p>
            <h1
              className={`font-display mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r ${accentGrad}`}
            >
              {title}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-300">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {hub === 'resolution-center' && (
              <button
                type="button"
                onClick={onOpenHelpChat}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25 cursor-pointer min-h-[42px]"
              >
                <MessageCircle className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                AI Help Assistant
              </button>
            )}
            {!analysisResult && hub !== 'management' && (
              <button
                type="button"
                onClick={onTrySample}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 cursor-pointer min-h-[42px]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Try Sample Request
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-5 md:grid-cols-2 ${
          items.length === 5 ? 'xl:grid-cols-3' : 'xl:grid-cols-2'
        }`}
      >
        {items.map((item) => {
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              className={`group flex h-full flex-col justify-between rounded-2xl border border-slate-700/75 dark-card-soft p-6 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-900/90 ${item.borderHover} cursor-pointer`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 shrink-0 ${item.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {item.metric && (
                    <span className="font-mono text-[11px] font-medium text-slate-400 tabular-nums text-right truncate max-w-[140px]">
                      {item.metric}
                    </span>
                  )}
                </div>

                <h2 className="font-display mt-4 text-lg font-bold text-white group-hover:text-cyan-100 transition-colors">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {item.description}
                </p>
              </div>

              <div
                className={`mt-5 inline-flex items-center gap-1.5 text-sm font-semibold ${item.accent}`}
              >
                <span>{item.cta}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
