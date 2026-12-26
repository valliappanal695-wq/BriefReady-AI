import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HelpCircle,
  KanbanSquare,
  Lightbulb,
  Loader2,
  Mail,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  ActivityEntry,
  BriefAnalysisResult,
  ProjectTask,
  ResolutionRecord,
  SmartSuggestion,
} from '../types/brief';
import {
  calculateKanbanMetrics,
  calculateProjectHealth,
  calculateRequirementMetrics,
  calculateTaskMetrics,
} from '../utils/metrics';
import type { AppView } from './Header';
import type { AnalysisFilterPreset } from './OrbitalHome';

interface DashboardViewProps {
  result: BriefAnalysisResult;
  tasks: ProjectTask[];
  suggestions: SmartSuggestion[];
  resolutionRecords: ResolutionRecord[];
  activityLog: ActivityEntry[];
  aiHealthTips: string[];
  onSaveAiHealthTips: (tips: string[]) => void;
  onNavigateView: (
    view: AppView,
    options?: { analysisFilter?: AnalysisFilterPreset }
  ) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const TONE_MAP = {
  emerald: {
    ring: '#10b981',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200',
    text: 'text-emerald-300',
  },
  amber: {
    ring: '#f59e0b',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
    text: 'text-amber-300',
  },
  rose: {
    ring: '#f43f5e',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-200',
    text: 'text-rose-300',
  },
};

export function DashboardView({
  result,
  tasks,
  suggestions,
  resolutionRecords,
  activityLog,
  aiHealthTips,
  onSaveAiHealthTips,
  onNavigateView,
  onNotify,
}: DashboardViewProps) {
  const [tipsLoading, setTipsLoading] = useState(false);
  const [tipsError, setTipsError] = useState<string | null>(null);
  const [hoveredSlice, setHoveredSlice] = useState<'confirmed' | 'unclear' | 'missing' | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const req = calculateRequirementMetrics(result);
  const checklist = calculateTaskMetrics(result.checklist);
  const kanban = calculateKanbanMetrics(tasks);
  const health = calculateProjectHealth(result, tasks);
  const toneStyle = TONE_MAP[health.tone];

  const overallProgress =
    kanban.total > 0 && checklist.total > 0
      ? Math.round((kanban.completionPct + checklist.completionPct) / 2)
      : kanban.total > 0
        ? kanban.completionPct
        : checklist.completionPct;

  const pendingApprovals = checklist.approvalPending;
  const openSuggestions = suggestions.filter((s) => s.status === 'pending').length;
  const appliedResolutions = resolutionRecords.filter((r) => r.state === 'applied').length;

  // SVG Donut Geometry for Requirements Chart
  const donutRadius = 56;
  const donutCirc = 2 * Math.PI * donutRadius;
  const confirmedLen = (req.confirmedPct / 100) * donutCirc;
  const unclearLen = (req.unclearPct / 100) * donutCirc;
  const missingLen = (req.missingPct / 100) * donutCirc;

  // Health Gauge Geometry
  const gaugeRadius = 48;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc - (health.score / 100) * gaugeCirc;

  // Alerts
  const alerts: Array<{ title: string; detail: string; target: AppView; tone: 'rose' | 'amber' | 'cyan' }> = [];
  if (kanban.overdue > 0) {
    alerts.push({
      title: `${kanban.overdue} overdue ${kanban.overdue === 1 ? 'task' : 'tasks'}`,
      detail: 'Update deadlines or complete overdue items on the Kanban board.',
      target: 'tasks',
      tone: 'rose',
    });
  }
  if (req.missing > 0) {
    alerts.push({
      title: `${req.missing} missing ${req.missing === 1 ? 'requirement' : 'requirements'}`,
      detail: 'Generate AI suggestions or run guided Q&A before quoting.',
      target: 'suggestions',
      tone: 'rose',
    });
  }
  if (pendingApprovals > 0) {
    alerts.push({
      title: `${pendingApprovals} pending client ${pendingApprovals === 1 ? 'approval' : 'approvals'}`,
      detail: 'Draft a quick approval email in the Client Message Generator.',
      target: 'messages',
      tone: 'amber',
    });
  }
  if (kanban.total === 0) {
    alerts.push({
      title: 'No Kanban tasks created yet',
      detail: 'Auto-generate tasks from confirmed requirements or sync your checklist.',
      target: 'tasks',
      tone: 'cyan',
    });
  }

  async function refreshAiHealthTips() {
    if (tipsLoading) return;
    setTipsLoading(true);
    setTipsError(null);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);

    try {
      const contextSummary = [
        `Requirements: ${req.confirmed} confirmed, ${req.unclear} unclear, ${req.missing} missing`,
        `Missing titles: ${result.missing.map((m) => m.title).join('; ') || 'None'}`,
        `Unclear titles: ${result.unclear.map((u) => u.title).join('; ') || 'None'}`,
        `Deliverables: ${checklist.completed}/${checklist.total} completed, ${pendingApprovals} awaiting client approval`,
        `Kanban Tasks: ${kanban.completed}/${kanban.total} completed, ${kanban.overdue} overdue`,
      ].join('\n');

      const res = await fetch('/api/health/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          score: health.score,
          status: health.status,
          contextSummary,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as {
        recommendations?: string[];
        error?: string;
      } | null;

      if (!res.ok || !data?.recommendations?.length) {
        throw new Error(data?.error || 'Could not refresh AI recommendations.');
      }

      onSaveAiHealthTips(data.recommendations);
      onNotify('AI health recommendations updated.', 'success');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setTipsError('Request timed out. Please retry.');
      } else {
        setTipsError(err instanceof Error ? err.message : 'Unable to reach AI service.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setTipsLoading(false);
    }
  }

  const displayedRecommendations =
    aiHealthTips.length > 0 ? aiHealthTips : health.recommendations;

  const barMax = Math.max(1, kanban.todo, kanban.inProgress, kanban.review, kanban.completed);

  return (
    <div className="space-y-8 animate-view-in">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-cyan-400">
            Feature 2 &amp; 5 · Interactive AI Project Dashboard
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            {result.projectTitle}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Real-time health score, interactive requirement and task charts, alerts, and recent project activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateView('suggestions')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer min-h-[38px]"
          >
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            Smart Suggestions {openSuggestions > 0 ? `(${openSuggestions})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('tasks')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer min-h-[38px]"
          >
            <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Open Kanban
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('messages')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 cursor-pointer min-h-[38px]"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            Draft Message
          </button>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-700/70 dark-card p-5">
          <p className="text-xs text-slate-400">Total Requirements</p>
          <p className="mt-1.5 font-mono text-3xl font-bold text-white tabular-nums">{req.total}</p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            <span className="text-emerald-300">{req.confirmed} confirmed</span> ·{' '}
            <span className="text-amber-300">{req.unclear} unclear</span> ·{' '}
            <span className="text-rose-300">{req.missing} missing</span>
          </p>
        </div>

        <div className="rounded-2xl border border-cyan-500/30 dark-card p-5">
          <p className="text-xs text-cyan-300">Overall Progress</p>
          <p className="mt-1.5 font-mono text-3xl font-bold text-white tabular-nums">
            {overallProgress}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 dark-card p-5">
          <p className="text-xs text-emerald-300">Tasks &amp; Deliverables</p>
          <p className="mt-1.5 font-mono text-3xl font-bold text-emerald-300 tabular-nums">
            {kanban.total > 0 ? `${kanban.completed}/${kanban.total}` : `${checklist.completed}/${checklist.total}`}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {kanban.total > 0
              ? `${kanban.pending} pending · ${kanban.overdue} overdue`
              : `${checklist.pending} checklist items pending`}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 dark-card p-5">
          <p className="text-xs text-amber-300">Pending Approvals</p>
          <p className="mt-1.5 font-mono text-3xl font-bold text-amber-200 tabular-nums">
            {pendingApprovals}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {appliedResolutions} gaps resolved so far
          </p>
        </div>
      </div>

      {/* Health Score + Interactive Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Project Health Score Gauge Card */}
        <section className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-violet-300">Project Health Score</p>
              <h2 className="font-display text-lg font-bold text-white">Live Score (0–100)</h2>
            </div>
            <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${toneStyle.badge}`}>
              {health.status}
            </span>
          </div>

          <div className="flex items-center gap-5">
            <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label={`Project health score ${health.score} out of 100`}>
              <circle cx="60" cy="60" r={gaugeRadius} fill="none" stroke="#1e293b" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r={gaugeRadius}
                fill="none"
                stroke={toneStyle.ring}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={gaugeCirc}
                strokeDashoffset={gaugeOffset}
                transform="rotate(-90 60 60)"
                className="transition-all duration-500"
              />
              <text x="60" y="59" textAnchor="middle" className="fill-white font-mono text-2xl font-bold">
                {health.score}
              </text>
              <text x="60" y="76" textAnchor="middle" className="fill-slate-400 text-[10px]">
                / 100
              </text>
            </svg>

            <ul className="space-y-1.5 text-xs min-w-0 flex-1">
              {health.reasons.slice(0, 4).map((r, idx) => (
                <li key={idx} className="flex items-start justify-between gap-2">
                  <span className="text-slate-300 leading-snug">{r.label}</span>
                  <span
                    className={`font-mono font-semibold shrink-0 tabular-nums ${
                      r.positive ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {r.impact}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                {aiHealthTips.length > 0 ? 'AI Recommendations' : 'Recommended Next Steps'}
              </p>
              <button
                type="button"
                disabled={tipsLoading}
                onClick={() => void refreshAiHealthTips()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                {tipsLoading ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                )}
                {tipsLoading ? 'Analyzing...' : 'Ask AI'}
              </button>
            </div>
            {tipsError && (
              <p role="alert" className="text-[11px] text-rose-300">{tipsError}</p>
            )}
            <ul className="space-y-1.5 text-xs text-slate-300">
              {displayedRecommendations.slice(0, 3).map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" aria-hidden="true" />
                  <span className="leading-relaxed">{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Interactive Requirements Donut Chart */}
        <section className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold text-emerald-300">Interactive Chart</p>
            <h2 className="font-display text-lg font-bold text-white">Requirements Breakdown</h2>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label="Requirements distribution chart">
              <circle cx="70" cy="70" r={donutRadius} fill="none" stroke="#1e293b" strokeWidth="18" />
              {req.total > 0 && (
                <>
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={hoveredSlice === 'confirmed' ? 22 : 18}
                    strokeDasharray={`${confirmedLen} ${donutCirc}`}
                    strokeDashoffset={0}
                    transform="rotate(-90 70 70)"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredSlice('confirmed')}
                    onMouseLeave={() => setHoveredSlice(null)}
                    onClick={() => onNavigateView('results', { analysisFilter: 'confirmed' })}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={hoveredSlice === 'unclear' ? 22 : 18}
                    strokeDasharray={`${unclearLen} ${donutCirc}`}
                    strokeDashoffset={-confirmedLen}
                    transform="rotate(-90 70 70)"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredSlice('unclear')}
                    onMouseLeave={() => setHoveredSlice(null)}
                    onClick={() => onNavigateView('results', { analysisFilter: 'unclear' })}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth={hoveredSlice === 'missing' ? 22 : 18}
                    strokeDasharray={`${missingLen} ${donutCirc}`}
                    strokeDashoffset={-(confirmedLen + unclearLen)}
                    transform="rotate(-90 70 70)"
                    className="cursor-pointer transition-all duration-200"
                    onMouseEnter={() => setHoveredSlice('missing')}
                    onMouseLeave={() => setHoveredSlice(null)}
                    onClick={() => onNavigateView('results', { analysisFilter: 'missing' })}
                  />
                </>
              )}
              <text x="70" y="68" textAnchor="middle" className="fill-white font-mono text-2xl font-bold">
                {hoveredSlice === 'confirmed'
                  ? `${req.confirmedPct}%`
                  : hoveredSlice === 'unclear'
                    ? `${req.unclearPct}%`
                    : hoveredSlice === 'missing'
                      ? `${req.missingPct}%`
                      : req.total}
              </text>
              <text x="70" y="84" textAnchor="middle" className="fill-slate-400 text-[10px]">
                {hoveredSlice ? hoveredSlice : 'total items'}
              </text>
            </svg>

            <div className="w-full space-y-2.5 text-xs">
              {(
                [
                  { id: 'confirmed', label: 'Confirmed', count: req.confirmed, pct: req.confirmedPct, dot: 'bg-emerald-500' },
                  { id: 'unclear', label: 'Unclear', count: req.unclear, pct: req.unclearPct, dot: 'bg-amber-400' },
                  { id: 'missing', label: 'Missing', count: req.missing, pct: req.missingPct, dot: 'bg-rose-500' },
                ] as const
              ).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onMouseEnter={() => setHoveredSlice(row.id)}
                  onMouseLeave={() => setHoveredSlice(null)}
                  onClick={() => onNavigateView('results', { analysisFilter: row.id })}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-left transition-colors hover:border-slate-600 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-slate-200 font-medium">
                    <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} aria-hidden="true" />
                    {row.label}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {row.count} ({row.pct}%)
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Kanban Task Distribution Chart */}
        <section className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-cyan-300">Execution Chart</p>
              <h2 className="font-display text-lg font-bold text-white">Task Distribution</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('tasks')}
              className="text-xs font-semibold text-cyan-300 hover:text-white cursor-pointer"
            >
              View Board
            </button>
          </div>

          <div className="space-y-3.5">
            {(
              [
                { label: 'To Do', count: kanban.todo, color: 'bg-slate-400' },
                { label: 'In Progress', count: kanban.inProgress, color: 'bg-cyan-400' },
                { label: 'Review', count: kanban.review, color: 'bg-amber-400' },
                { label: 'Completed', count: kanban.completed, color: 'bg-emerald-400' },
              ] as const
            ).map((bar) => (
              <button
                key={bar.label}
                type="button"
                onClick={() => onNavigateView('tasks')}
                className="w-full space-y-1 text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 group-hover:text-white transition-colors">
                    {bar.label}
                  </span>
                  <span className="font-mono text-slate-200 tabular-nums">{bar.count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${bar.color} transition-all duration-500`}
                    style={{ width: `${Math.round((bar.count / barMax) * 100)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>

          {kanban.total === 0 && (
            <p className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-400">
              No Kanban tasks yet. Open Tasks &amp; Kanban to auto-generate tasks or sync your {checklist.total} checklist items.
            </p>
          )}
        </section>
      </div>

      {/* Alerts + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Alerts */}
        <section className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">
              Important Alerts ({alerts.length})
            </h2>
          </div>

          {alerts.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 text-sm text-emerald-100">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
              Everything looks on track—no overdue tasks, missing requirements, or pending approvals.
            </div>
          ) : (
            <div className="space-y-2.5">
              {alerts.map((alert, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onNavigateView(alert.target)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    alert.tone === 'rose'
                      ? 'border-rose-500/35 bg-rose-500/[0.07] hover:bg-rose-500/[0.12]'
                      : alert.tone === 'amber'
                        ? 'border-amber-500/35 bg-amber-500/[0.07] hover:bg-amber-500/[0.12]'
                        : 'border-cyan-500/35 bg-cyan-500/[0.07] hover:bg-cyan-500/[0.12]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{alert.title}</p>
                    <p className="mt-0.5 text-xs text-slate-300">{alert.detail}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="rounded-2xl border border-slate-700/70 dark-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">Recent Activity</h2>
          </div>

          {activityLog.length === 0 ? (
            <p className="text-sm text-slate-400">
              Actions like generating suggestions, moving tasks, updating the brief, and drafting client messages will appear here.
            </p>
          ) : (
            <ul className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {activityLog.slice(0, 12).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-slate-200 leading-relaxed">{entry.message}</span>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
                    {new Date(entry.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Quick Navigation Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            { view: 'resolve', label: 'Resolve Missing', Icon: HelpCircle },
            { view: 'suggestions', label: 'Smart Suggestions', Icon: Lightbulb },
            { view: 'tasks', label: 'Tasks & Kanban', Icon: KanbanSquare },
            { view: 'messages', label: 'Client Messages', Icon: Mail },
            { view: 'brief', label: 'Brief Editor', Icon: FileText },
            { view: 'deliverables', label: 'Checklist', Icon: ClipboardCheck },
          ] as const
        ).map((item) => {
          const Icon = item.Icon;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigateView(item.view)}
              className="flex items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/60 px-3.5 py-3 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white transition-colors cursor-pointer"
            >
              <Icon className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tiny legend note confirming dynamic updates */}
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Health Score formula: Requirement Clarity (up to 55) + Execution Progress (up to 45) minus Missing (-5 each), Pending Approvals (-3 each), and Overdue Tasks (-8 each), clamped 0–100.
      </p>
    </div>
  );
}
