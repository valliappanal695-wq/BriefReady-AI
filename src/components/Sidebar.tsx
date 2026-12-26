import { useEffect } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  Compass,
  FileText,
  Gamepad2,
  Home,
  Info,
  KanbanSquare,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
  X,
} from 'lucide-react';
import type { AppView } from './Header';

interface SidebarProps {
  activeView: AppView;
  hasActiveAnalysis: boolean;
  requirementTotal: number;
  missingRemaining: number;
  questionsCount: number;
  checklistCompleted: number;
  checklistTotal: number;
  healthScore?: number;
  pendingSuggestions?: number;
  openTasksCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: AppView) => void;
}

interface NavEntry {
  id: AppView;
  label: string;
  Icon: typeof Home;
}

const ORBIT_HUB_NAV: NavEntry[] = [
  { id: 'home', label: 'Solar Home', Icon: Home },
  { id: 'workspace', label: 'Project Workspace', Icon: Sparkles },
  { id: 'resolution-center', label: 'Resolution Center', Icon: Compass },
  { id: 'management', label: 'Project Management', Icon: Layers },
];

const WORKFLOW_NAV: NavEntry[] = [
  { id: 'review', label: 'New Project', Icon: Sparkles },
  { id: 'dashboard', label: 'AI Dashboard', Icon: LayoutDashboard },
  { id: 'results', label: 'Analysis Results', Icon: BarChart3 },
  { id: 'resolve', label: 'Resolve Missing', Icon: Lightbulb },
  { id: 'suggestions', label: 'Smart Suggestions', Icon: Wand2 },
  { id: 'tasks', label: 'Tasks & Kanban', Icon: KanbanSquare },
  { id: 'messages', label: 'Client Messages', Icon: Mail },
  { id: 'brief', label: 'Project Brief', Icon: FileText },
  { id: 'deliverables', label: 'Deliverables', Icon: ClipboardCheck },
  { id: 'questions', label: 'Client Questions', Icon: MessageSquare },
  { id: 'progress', label: 'Progress Tracker', Icon: TrendingUp },
];

const EXTRA_NAV: NavEntry[] = [
  { id: 'challenge', label: 'Quick Challenge', Icon: Gamepad2 },
  { id: 'quality', label: 'Quality & Reliability', Icon: ShieldCheck },
  { id: 'about', label: 'About BriefReady', Icon: Info },
];

export function Sidebar({
  activeView,
  hasActiveAnalysis,
  requirementTotal,
  missingRemaining,
  questionsCount,
  checklistCompleted,
  checklistTotal,
  healthScore,
  pendingSuggestions = 0,
  openTasksCount = 0,
  mobileOpen,
  onCloseMobile,
  onSelectView,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseMobile();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  function handleNavClick(view: AppView) {
    onSelectView(view);
    onCloseMobile();
  }

  function renderNavGroup(items: NavEntry[], heading: string) {
    return (
      <div className="space-y-1">
        <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-500">
          {heading}
        </p>
        <nav aria-label={heading} className="space-y-0.5">
          {items.map((item) => {
            const isActive = activeView === item.id;
            const ItemIcon = item.Icon;

            let badge: string | null = null;
            if (item.id === 'dashboard' && hasActiveAnalysis && healthScore !== undefined) {
              badge = `${healthScore}`;
            } else if (item.id === 'results' && hasActiveAnalysis) {
              badge = String(requirementTotal);
            } else if (item.id === 'resolve' && hasActiveAnalysis) {
              badge = String(missingRemaining);
            } else if (item.id === 'suggestions' && hasActiveAnalysis && pendingSuggestions > 0) {
              badge = String(pendingSuggestions);
            } else if (item.id === 'tasks' && hasActiveAnalysis && openTasksCount > 0) {
              badge = String(openTasksCount);
            } else if (item.id === 'questions' && hasActiveAnalysis) {
              badge = String(questionsCount);
            } else if (item.id === 'deliverables' && hasActiveAnalysis) {
              badge = `${checklistCompleted}/${checklistTotal}`;
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap min-h-[38px] ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/22 via-indigo-600/16 to-cyan-500/12 text-white ring-1 ring-cyan-400/35'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ItemIcon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive ? 'text-cyan-300' : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {badge && (
                  <span className="font-mono text-[11px] font-medium text-slate-400 tabular-nums shrink-0">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#081022] px-3.5 py-5 overflow-y-auto">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:rounded-lg"
            aria-label="BriefReady Home"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white shadow-sm ring-1 ring-white/15"
            >
              <svg width="19" height="19" viewBox="0 0 20 20" fill="none">
                <rect x="3.5" y="2.5" width="13" height="15" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M6.75 7.25H13.25" stroke="#CFFAFE" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M6.75 10.5H13.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M6.75 13.75H10.5" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              BriefReady
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {renderNavGroup(ORBIT_HUB_NAV, 'Orbits')}
        <div className="border-t border-slate-800/80 pt-4">
          {renderNavGroup(WORKFLOW_NAV, 'Workspace')}
        </div>
        <div className="border-t border-slate-800/80 pt-4">
          {renderNavGroup(EXTRA_NAV, 'Learn & Trust')}
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-semibold text-slate-200">
          <ShieldCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          <span>No sign-in required</span>
        </div>
        <p className="mt-1.5 leading-relaxed text-slate-400">
          Projects are saved locally in this browser. AI requests are processed statelessly.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-800/80 no-print">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[84vw] border-r border-slate-800 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
