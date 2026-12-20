import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import type { RequirementMetrics } from '../utils/metrics';

interface ResultsSummaryCardProps {
  metrics: RequirementMetrics;
}

const STATUS_STYLES = {
  emerald: {
    badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200',
    icon: CheckCircle2,
  },
  amber: {
    badge: 'border-amber-500/35 bg-amber-500/15 text-amber-200',
    icon: AlertTriangle,
  },
  rose: {
    badge: 'border-rose-500/35 bg-rose-500/15 text-rose-200',
    icon: HelpCircle,
  },
  slate: {
    badge: 'border-slate-600 bg-slate-800 text-slate-200',
    icon: HelpCircle,
  },
};

export function ResultsSummaryCard({ metrics }: ResultsSummaryCardProps) {
  const toneStyle = STATUS_STYLES[metrics.completenessTone];
  const StatusIcon = toneStyle.icon;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
      <div className="flex flex-col gap-4 border-b border-slate-800/80 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Requirement Summary
          </p>
          <p className="mt-1 text-sm text-slate-300">
            {metrics.completenessSummary}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shrink-0 whitespace-nowrap ${toneStyle.badge}`}
        >
          <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{metrics.completenessLabel}</span>
        </div>
      </div>

      {/* Dynamic Counts Row */}
      <div className="grid grid-cols-2 divide-y divide-slate-800/80 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-6 py-4">
          <p className="text-xs font-medium text-slate-400">Total Identified</p>
          <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
            {metrics.total}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Unique items</p>
        </div>

        <div className="px-6 py-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Confirmed
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {metrics.confirmed}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
            {metrics.confirmedPct}% of total
          </p>
        </div>

        <div className="px-6 py-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Unclear
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {metrics.unclear}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
            {metrics.unclearPct}% of total
          </p>
        </div>

        <div className="px-6 py-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-rose-300">
            <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Missing
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            {metrics.missing}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
            {metrics.missingPct}% of total
          </p>
        </div>
      </div>

      {/* Distribution Bar */}
      <div className="border-t border-slate-800/80 bg-slate-950/40 px-6 py-4">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>Requirement distribution (calculated live from AI findings)</span>
          <span className="font-mono tabular-nums">
            Completeness: {metrics.confirmedPct}%
          </span>
        </div>
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800"
          role="img"
          aria-label={`Requirement distribution: ${metrics.confirmedPct}% confirmed, ${metrics.unclearPct}% unclear, ${metrics.missingPct}% missing`}
        >
          {metrics.confirmedPct > 0 && (
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${metrics.confirmedPct}%` }}
            />
          )}
          {metrics.unclearPct > 0 && (
            <div
              className="h-full bg-amber-400 transition-all duration-300"
              style={{ width: `${metrics.unclearPct}%` }}
            />
          )}
          {metrics.missingPct > 0 && (
            <div
              className="h-full bg-rose-500 transition-all duration-300"
              style={{ width: `${metrics.missingPct}%` }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
