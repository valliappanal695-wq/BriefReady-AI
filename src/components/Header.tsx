import { ArrowLeft, Menu, Plus } from 'lucide-react';

export type AppView =
  | 'home'
  | 'workspace'
  | 'resolution-center'
  | 'management'
  | 'dashboard'
  | 'suggestions'
  | 'tasks'
  | 'messages'
  | 'review'
  | 'results'
  | 'resolve'
  | 'brief'
  | 'deliverables'
  | 'questions'
  | 'progress'
  | 'challenge'
  | 'quality'
  | 'about';

interface HeaderProps {
  activeView: AppView;
  onOpenMobileMenu: () => void;
  onNavigateView: (view: AppView) => void;
  onNewReview: () => void;
}

const VIEW_TITLES: Record<AppView, string> = {
  home: 'Home',
  workspace: 'Project Workspace',
  'resolution-center': 'Resolution Center',
  management: 'Project Management',
  dashboard: 'AI Dashboard',
  suggestions: 'Smart Suggestions',
  tasks: 'Tasks & Kanban',
  messages: 'Client Messages',
  review: 'New Project',
  results: 'Analysis Results',
  resolve: 'Missing Information Resolution',
  brief: 'Project Brief',
  deliverables: 'Deliverables',
  questions: 'Client Questions',
  progress: 'Progress Tracker',
  challenge: 'Quick Challenge',
  quality: 'Quality & Reliability',
  about: 'About BriefReady',
};

export function Header({
  activeView,
  onOpenMobileMenu,
  onNavigateView,
  onNewReview,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#081022]/90 backdrop-blur-md no-print">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/70 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer shrink-0"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateView('home')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-400/50 hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Back to Home</span>
            <span className="sm:hidden">Home</span>
          </button>

          <div className="hidden items-center gap-2 text-sm md:flex min-w-0">
            <span className="text-slate-500" aria-hidden="true">/</span>
            <span className="font-semibold text-slate-100 truncate">
              {VIEW_TITLES[activeView]}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onNewReview}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>New Project</span>
          </button>
        </div>
      </div>
    </header>
  );
}
