import { Loader2, Sparkles } from 'lucide-react';

export function LoadingSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-6 animate-view-in"
    >
      <div className="overflow-hidden rounded-2xl border border-violet-500/35 dark-card">
        <div className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/25 to-blue-600/25 ring-1 ring-violet-500/40 shrink-0">
              <Loader2 className="h-5 w-5 animate-spin text-violet-300" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400 shrink-0" aria-hidden="true" />
                <p className="font-display text-base font-bold text-white">
                  Analysing client project request...
                </p>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Extracting confirmed requirements, flagging vague wording, identifying missing details, and drafting your brief document.
              </p>
            </div>
          </div>
        </div>
        <div className="relative h-1 w-full overflow-hidden bg-slate-800">
          <div className="animate-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-violet-500 to-blue-400" />
        </div>
      </div>

      {/* Skeleton matching 3-card Green / Amber / Red intelligence dashboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {[
          { label: 'Confirmed', border: 'border-emerald-500/25', wash: 'bg-emerald-500/[0.06]' },
          { label: 'Unclear', border: 'border-amber-500/25', wash: 'bg-amber-500/[0.06]' },
          { label: 'Missing', border: 'border-rose-500/25', wash: 'bg-rose-500/[0.06]' },
        ].map((card) => (
          <div
            key={card.label}
            className={`overflow-hidden rounded-2xl border dark-card ${card.border}`}
          >
            <div className={`border-b border-slate-800/80 px-6 py-5 ${card.wash}`}>
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 animate-pulse rounded-xl bg-white/10" />
                <div className="h-8 w-12 animate-pulse rounded-lg bg-white/10" />
              </div>
              <div className="mt-3 h-4 w-28 animate-pulse rounded bg-white/10" />
            </div>
            <div className="space-y-4 p-6">
              {[1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="space-y-2 border-b border-slate-800/70 pb-4 last:border-b-0 last:pb-0"
                >
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-700/70" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-800" />
                  <div className="h-3 w-5/6 animate-pulse rounded bg-slate-800/70" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
