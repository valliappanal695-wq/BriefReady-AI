import { CheckCircle2, Clock, Loader2, Sparkles, X } from 'lucide-react';

export type AnalysisPhase = 'validating' | 'analyzing' | 'parsing';

interface LoadingSkeletonProps {
  phase: AnalysisPhase;
  elapsedSec: number;
  timeoutSec: number;
  onCancel: () => void;
}

const STEPS: { id: AnalysisPhase; label: string; detail: string }[] = [
  {
    id: 'validating',
    label: 'Request validated',
    detail: 'Checked length and prepared text for Gemini AI.',
  },
  {
    id: 'analyzing',
    label: 'Gemini AI analysing requirements',
    detail: 'Extracting confirmed facts, unclear wording, missing info, brief, checklist, and questions.',
  },
  {
    id: 'parsing',
    label: 'Loading structured sections',
    detail: 'Verifying every generated section before displaying results.',
  },
];

export function LoadingSkeleton({
  phase,
  elapsedSec,
  timeoutSec,
  onCancel,
}: LoadingSkeletonProps) {
  const activeIdx = STEPS.findIndex((s) => s.id === phase);
  const remainingSec = Math.max(0, timeoutSec - elapsedSec);
  const isSlow = elapsedSec >= 16 && phase === 'analyzing';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="space-y-6 animate-view-in"
    >
      <div className="overflow-hidden rounded-2xl border border-violet-500/35 dark-card">
        <div className="flex flex-col gap-5 p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/25 to-blue-600/25 ring-1 ring-violet-500/40 shrink-0">
                <Loader2 className="h-5 w-5 animate-spin text-violet-300" aria-hidden="true" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-violet-400 shrink-0" aria-hidden="true" />
                  <p className="font-display text-base font-bold text-white">
                    {phase === 'parsing'
                      ? 'Preparing your structured brief...'
                      : 'Analysing client project request...'}
                  </p>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Real Gemini AI analysis is running. Your original input stays safe below.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-300 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                {elapsedSec}s elapsed
              </span>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-100 cursor-pointer min-h-[34px]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
            </div>
          </div>

          {/* Real lifecycle step tracker (no fake percentage progress) */}
          <ol className="grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-4 sm:grid-cols-3">
            {STEPS.map((step, idx) => {
              const isDone = idx < activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <li
                  key={step.id}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                    isCurrent
                      ? 'border-cyan-400/45 bg-cyan-500/[0.08] text-white'
                      : isDone
                        ? 'border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-100'
                        : 'border-slate-800/80 bg-slate-950/40 text-slate-500'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : isCurrent ? (
                    <Loader2 className="mt-0.5 h-4 w-4 animate-spin text-cyan-300 shrink-0" aria-hidden="true" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="mt-1 h-3 w-3 rounded-full border border-slate-600 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{step.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {step.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {isSlow && (
            <p className="text-xs text-amber-200/90 tabular-nums">
              Taking a little longer than usual — still waiting for Gemini AI (auto-timeout in {remainingSec}s so you can retry if needed).
            </p>
          )}
        </div>

        {/* Indeterminate shimmer bar (never fakes a completion percentage) */}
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
