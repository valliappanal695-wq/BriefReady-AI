import { ArrowRight, FileSearch, Sparkles } from 'lucide-react';

interface EmptyWorkspaceStateProps {
  title: string;
  description: string;
  onStartReview: () => void;
  onTrySample: () => void;
}

export function EmptyWorkspaceState({
  title,
  description,
  onStartReview,
  onTrySample,
}: EmptyWorkspaceStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 dark-card-soft px-6 py-16 text-center animate-view-in">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30">
        <FileSearch className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="font-display mt-5 text-2xl font-bold tracking-tight text-white">
        {title}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
        {description}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onStartReview}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 transition-all cursor-pointer min-h-[44px]"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          Start New Review
        </button>
        <button
          type="button"
          onClick={onTrySample}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer min-h-[44px]"
        >
          Try Sample Request
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
