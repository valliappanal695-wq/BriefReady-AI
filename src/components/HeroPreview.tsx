import { AlertTriangle, CheckCircle2, FileText, HelpCircle, ListChecks, MessageSquare } from 'lucide-react';

export function HeroPreview() {
  return (
    <div className="relative" aria-hidden="true">
      {/* Subtle violet/blue atmospheric glow */}
      <div className="pointer-events-none absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-violet-600/20 via-indigo-600/10 to-blue-600/20 blur-2xl" />

      <div className="overflow-hidden rounded-2xl border border-slate-700/70 bg-[#0D1528] shadow-2xl ring-1 ring-white/[0.04]">
        {/* Window Top Chrome */}
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/70 px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="ml-2 text-xs font-medium text-slate-300 truncate">
              AI Intelligence Dashboard · Sample Preview
            </span>
          </div>
          <span className="font-mono text-[11px] font-medium text-violet-300 shrink-0">
            Bakery Site
          </span>
        </div>

        <div className="space-y-3.5 p-4 sm:p-5">
          {/* 3-Card Confirmed / Unclear / Missing Preview */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* Green Confirmed */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] p-3.5">
              <div className="flex items-center justify-between">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span className="font-mono text-2xl font-bold leading-none text-emerald-300 tabular-nums">
                  04
                </span>
              </div>
              <p className="mt-2.5 text-[11px] font-bold tracking-wide text-emerald-200 uppercase">
                Confirmed
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                Cake catalog &amp; custom orders
              </p>
            </div>

            {/* Amber Unclear */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3.5">
              <div className="flex items-center justify-between">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <span className="font-mono text-2xl font-bold leading-none text-amber-300 tabular-nums">
                  03
                </span>
              </div>
              <p className="mt-2.5 text-[11px] font-bold tracking-wide text-amber-200 uppercase">
                Unclear
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                &ldquo;Fresh, modern&rdquo; style direction
              </p>
            </div>

            {/* Red Missing */}
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/[0.07] p-3.5">
              <div className="flex items-center justify-between">
                <HelpCircle className="h-4 w-4 text-rose-400" />
                <span className="font-mono text-2xl font-bold leading-none text-rose-300 tabular-nums">
                  05
                </span>
              </div>
              <p className="mt-2.5 text-[11px] font-bold tracking-wide text-rose-200 uppercase">
                Missing
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-300">
                Budget cap &amp; launch date
              </p>
            </div>
          </div>

          {/* White Mini Document Surface Preview */}
          <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 text-slate-900 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                <span className="font-display text-xs font-bold text-slate-900">
                  Generated Brief Document
                </span>
              </div>
              <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 rounded px-1.5 py-0.5">
                To Be Confirmed
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 border border-slate-200/70 text-slate-700">
                <ListChecks className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="truncate font-medium">Deliverables Checklist</span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 border border-slate-200/70 text-slate-700">
                <MessageSquare className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                <span className="truncate font-medium">Client Questions</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
