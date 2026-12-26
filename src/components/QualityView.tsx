import { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Compass,
  Eye,
  FlaskConical,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHALLENGE_QUESTIONS, scoreChallengeAnswers } from '../data/challenge';
import { formatFullReportAsText, isQuoteVerbatim } from '../utils/formatting';
import { calculateRequirementMetrics, calculateTaskMetrics } from '../utils/metrics';
import type { BriefAnalysisResult } from '../types/brief';

type CheckStatus = 'idle' | 'running' | 'pass' | 'fail';

interface LiveCheckItem {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
}

const INITIAL_CHECKS: LiveCheckItem[] = [
  { id: 'empty-api', name: 'Empty input rejected by server validation', status: 'idle', detail: 'Not run yet' },
  { id: 'api-health', name: 'Backend API health endpoint responds', status: 'idle', detail: 'Not run yet' },
  { id: 'quote-check', name: 'Verbatim quote matcher verifies source wording', status: 'idle', detail: 'Not run yet' },
  { id: 'req-math', name: 'Requirement completeness counts sum accurately', status: 'idle', detail: 'Not run yet' },
  { id: 'task-math', name: 'Checklist completion stays independent of requirements', status: 'idle', detail: 'Not run yet' },
  { id: 'quiz-score', name: 'Quick Challenge scoring calculates correctly', status: 'idle', detail: 'Not run yet' },
  { id: 'report-export', name: 'Full report formatter includes all sections', status: 'idle', detail: 'Not run yet' },
];

const MANUAL_SCENARIOS = [
  'Valid clear project request (e.g., Detailed Web Brief sample)',
  'Vague project request (e.g., Vague Client Email sample)',
  'Request with missing information (e.g., Short Chat Message sample)',
  'Long project description handling (up to 40,000 chars)',
  'API failure or network interruption message',
  'Editing items inside Analysis, Brief Editor, Checklist, and Questions',
  'Copying sections and Copy Full Report to clipboard',
  'Checklist checkbox completion updates Progress page',
  'Navigation across all 11 dedicated pages and all 14 floating home cards on desktop and mobile',
  'Floating BriefReady AI Help answers with live project context and quick navigation buttons',
];

const QUALITY_CRITERIA = [
  {
    code: '1',
    title: 'UI and UX Quality',
    Icon: Sparkles,
    tone: 'text-violet-300 bg-violet-500/15 ring-violet-500/30',
    points: [
      'Interactive floating orbital homepage with glassmorphism cards and calm drift.',
      'Dedicated multi-page layout keeping dark workspace and white brief surface distinct.',
      'Smooth outward expansion transitions respecting reduced-motion preferences.',
    ],
  },
  {
    code: '2',
    title: 'Usability',
    Icon: Users,
    tone: 'text-cyan-300 bg-cyan-500/15 ring-cyan-500/30',
    points: [
      'Clear Back to Home button and sidebar navigation on every workspace page.',
      'Simple Client Message / Project Notes selector with sample presets.',
      'Actionable inline validation, loading progress, and copy feedback.',
    ],
  },
  {
    code: '3',
    title: 'Security',
    Icon: ShieldCheck,
    tone: 'text-emerald-300 bg-emerald-500/15 ring-emerald-500/30',
    points: [
      'Gemini API key stays strictly server-side in environment variables.',
      'Inputs are sanitized, length-bounded, and rate-limited on the backend.',
      'Requests are processed statelessly with no database storing client text.',
    ],
  },
  {
    code: '4',
    title: 'Code Quality',
    Icon: Code2,
    tone: 'text-indigo-300 bg-indigo-500/15 ring-indigo-500/30',
    points: [
      'Modular TypeScript components separated by page and responsibility.',
      'Shared metric calculations and formatting utilities prevent duplication.',
      'Typed interfaces across server responses, briefs, checklists, and quizzes.',
    ],
  },
  {
    code: '5',
    title: 'Efficiency',
    Icon: Zap,
    tone: 'text-amber-300 bg-amber-500/15 ring-amber-500/30',
    points: [
      'Compositor-only orbital animations avoid layout thrashing.',
      'Prevents duplicate submissions while an AI request is running.',
      'Edits update immediately in memory without unnecessary repeat API calls.',
    ],
  },
  {
    code: '6',
    title: 'Accessibility',
    Icon: Eye,
    tone: 'text-rose-300 bg-rose-500/15 ring-rose-500/30',
    points: [
      'Keyboard navigation, visible cyan focus rings, and Ctrl/Cmd+Enter shortcut.',
      'Accessible form labels, aria-live error/status alerts, and high contrast.',
      'Statuses use icons and text labels—never communicated by colour alone.',
    ],
  },
  {
    code: '7',
    title: 'Real-World Problem Alignment',
    Icon: Compass,
    tone: 'text-blue-300 bg-blue-500/15 ring-blue-500/30',
    points: [
      'Directly addresses vague client emails, scope creep, and missed requirements.',
      'Preserves verbatim client quotes separately from user-provided resolutions.',
      'Produces practical outputs: structured briefs, deliverables, and client questions.',
    ],
  },
  {
    code: '8',
    title: 'Innovation & Scalability',
    Icon: Layers,
    tone: 'text-violet-300 bg-violet-500/15 ring-violet-500/30',
    points: [
      'Three-path Missing Information Resolution (Guided, Remedy, Contextual Chat).',
      'Context-aware floating AI Help Assistant available across every page.',
      'Clean Express + Vite API structure ready for future integrations or team storage.',
    ],
  },
];

export function QualityView() {
  const [checks, setChecks] = useState<LiveCheckItem[]>(INITIAL_CHECKS);
  const [isRunning, setIsRunning] = useState(false);
  const [hasExecuted, setHasExecuted] = useState(false);
  const [manualChecked, setManualChecked] = useState<Record<number, boolean>>({});

  async function runSelfChecks() {
    if (isRunning) return;
    setIsRunning(true);
    setHasExecuted(true);
    setChecks(INITIAL_CHECKS.map((c) => ({ ...c, status: 'running', detail: 'Running...' })));

    const results: LiveCheckItem[] = [];

    // 1. Real server empty input validation
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectText: '   ' }),
      });
      const ok = res.status === 400;
      results.push({
        id: 'empty-api',
        name: 'Empty input rejected by server validation',
        status: ok ? 'pass' : 'fail',
        detail: ok ? 'Returned HTTP 400 as expected' : `Unexpected status HTTP ${res.status}`,
      });
    } catch {
      results.push({
        id: 'empty-api',
        name: 'Empty input rejected by server validation',
        status: 'fail',
        detail: 'Could not reach /api/analyze',
      });
    }

    // 2. Real backend health check
    try {
      const res = await fetch('/api/health');
      const ok = res.ok;
      results.push({
        id: 'api-health',
        name: 'Backend API health endpoint responds',
        status: ok ? 'pass' : 'fail',
        detail: ok ? `Returned HTTP ${res.status}` : `Unexpected status HTTP ${res.status}`,
      });
    } catch {
      results.push({
        id: 'api-health',
        name: 'Backend API health endpoint responds',
        status: 'fail',
        detail: 'Health endpoint unreachable',
      });
    }

    // 3. Verbatim quote check logic
    const quoteOk =
      isQuoteVerbatim('browse our cakes', 'People should browse our cakes online.') &&
      !isQuoteVerbatim('mobile iOS app', 'People should browse our cakes online.');
    results.push({
      id: 'quote-check',
      name: 'Verbatim quote matcher verifies source wording',
      status: quoteOk ? 'pass' : 'fail',
      detail: quoteOk ? 'Matched real phrase and rejected non-matching phrase' : 'Quote assertion failed',
    });

    // 4. Requirement completeness math
    const synthetic: BriefAnalysisResult = {
      projectTitle: 'Self-Check Sample',
      summaryNote: 'Unit test fixture',
      confirmed: [
        { id: 'c1', title: 'A', detail: 'd', quote: 'q' },
        { id: 'c2', title: 'B', detail: 'd', quote: 'q' },
      ],
      unclear: [{ id: 'u1', title: 'C', detail: 'd', quote: 'q' }],
      missing: [{ id: 'm1', title: 'D', detail: 'd', quote: '' }],
      brief: {
        overview: 'Test',
        objectives: ['Obj'],
        targetAudience: 'To Be Confirmed',
        confirmedRequirements: ['A', 'B'],
        unclearRequirements: ['C'],
        missingInformation: ['D'],
        scopeOfWork: ['Scope'],
        expectedDeliverables: ['Deliv'],
        constraintsAndDeadlines: ['To Be Confirmed'],
      },
      checklist: [
        { id: 't1', text: 'Task 1', completed: true, needsClientApproval: false, sourceQuote: '', notes: '' },
        { id: 't2', text: 'Task 2', completed: false, needsClientApproval: true, sourceQuote: '', notes: '' },
      ],
      questions: [{ id: 'q1', priority: 'high', question: 'Budget?', reason: 'Missing' }],
    };

    const reqMetrics = calculateRequirementMetrics(synthetic);
    const reqOk =
      reqMetrics.total === 4 &&
      reqMetrics.confirmed === 2 &&
      reqMetrics.confirmedPct + reqMetrics.unclearPct + reqMetrics.missingPct === 100;
    results.push({
      id: 'req-math',
      name: 'Requirement completeness counts sum accurately',
      status: reqOk ? 'pass' : 'fail',
      detail: reqOk
        ? `Total=${reqMetrics.total} (${reqMetrics.confirmedPct}% / ${reqMetrics.unclearPct}% / ${reqMetrics.missingPct}%)`
        : 'Percentage sum mismatch',
    });

    // 5. Task completion independent calculation
    const taskMetrics = calculateTaskMetrics(synthetic.checklist);
    const taskOk =
      taskMetrics.total === 2 &&
      taskMetrics.completed === 1 &&
      taskMetrics.approvalPending === 1 &&
      taskMetrics.completionPct === 50;
    results.push({
      id: 'task-math',
      name: 'Checklist completion stays independent of requirements',
      status: taskOk ? 'pass' : 'fail',
      detail: taskOk
        ? `Task completion=${taskMetrics.completionPct}% vs requirement total=${reqMetrics.total}`
        : 'Task calculation mismatch',
    });

    // 6. Quick Challenge scoring
    const dummyAnswers: Record<string, number> = {};
    CHALLENGE_QUESTIONS.forEach((q, i) => {
      dummyAnswers[q.id] = i === 0 ? q.correctIndex : (q.correctIndex + 1) % q.options.length;
    });
    const quizResult = scoreChallengeAnswers(CHALLENGE_QUESTIONS, dummyAnswers);
    const quizOk = quizResult.correct === 1 && quizResult.total === CHALLENGE_QUESTIONS.length;
    results.push({
      id: 'quiz-score',
      name: 'Quick Challenge scoring calculates correctly',
      status: quizOk ? 'pass' : 'fail',
      detail: quizOk ? `Scored ${quizResult.correct}/${quizResult.total} (${quizResult.percentage}%)` : 'Quiz score mismatch',
    });

    // 7. Report formatter completeness
    const report = formatFullReportAsText(synthetic, []);
    const reportOk =
      report.includes('CONFIRMED REQUIREMENTS') &&
      report.includes('PROJECT BRIEF') &&
      report.includes('DELIVERABLES CHECKLIST') &&
      report.includes('CLIENT CLARIFICATION QUESTIONS') &&
      report.includes('RESOLUTION HISTORY');
    results.push({
      id: 'report-export',
      name: 'Full report formatter includes all sections',
      status: reportOk ? 'pass' : 'fail',
      detail: reportOk ? 'All 5 report sections present' : 'Missing expected report section',
    });

    setChecks(results);
    setIsRunning(false);
  }

  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const failedCount = checks.filter((c) => c.status === 'fail').length;
  const manualDoneCount = Object.values(manualChecked).filter(Boolean).length;

  return (
    <div className="space-y-8 animate-view-in">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wide text-violet-400">
          Quality &amp; Reliability Center
        </p>
        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
          Nine Quality &amp; Reliability Standards
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Implementation principles behind BriefReady—paired with executable self-checks that remain pending until you run them. No fabricated scores or pre-filled pass badges.
        </p>
      </div>

      {/* Standards 1-8 (plus Standard 9: Testing below) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {QUALITY_CRITERIA.map((item) => {
          const Icon = item.Icon;
          return (
            <div
              key={item.code}
              className="rounded-2xl border border-slate-700/70 dark-card p-6 transition-colors hover:border-slate-600"
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 shrink-0 ${item.tone}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[11px] font-semibold text-slate-500">
                    Criterion {item.code}
                  </p>
                  <h2 className="font-display text-base font-bold text-white">
                    {item.title}
                  </h2>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-xs leading-relaxed text-slate-300">
                {item.points.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-violet-400 shrink-0" aria-hidden="true" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Criterion F: Testing (Live Self-Checks + Manual Test Checklist) */}
      <section className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
        <div className="flex flex-col gap-4 border-b border-slate-800/80 bg-slate-900/60 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30 shrink-0">
              <FlaskConical className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-mono text-[11px] font-semibold text-slate-400">
                Standard 9
              </p>
              <h2 className="font-display text-lg font-bold text-white">
                Testing &amp; Live Verification
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Results stay blank until you click Run Checks. No pre-filled or fake pass statuses.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isRunning}
            onClick={() => void runSelfChecks()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Running Checks...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                Run Checks
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-800/80 lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {/* Executable Automated Checks */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">
                Automated Checks
              </h3>
              {hasExecuted && !isRunning && (
                <span className="font-mono text-xs tabular-nums text-slate-300">
                  {passedCount} passed · {failedCount} failed
                </span>
              )}
            </div>

            <ul className="space-y-2.5">
              {checks.map((chk) => (
                <li
                  key={chk.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-200">{chk.name}</p>
                    <p className="mt-0.5 text-slate-400">{chk.detail}</p>
                  </div>
                  <span className="shrink-0 font-semibold">
                    {chk.status === 'idle' && (
                      <span className="text-slate-500">Pending</span>
                    )}
                    {chk.status === 'running' && (
                      <Loader2 className="h-4 w-4 animate-spin text-violet-400" aria-label="Running" />
                    )}
                    {chk.status === 'pass' && (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Pass
                      </span>
                    )}
                    {chk.status === 'fail' && (
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Fail
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Interactive Manual Scenario Checklist */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">
                End-to-End Walkthrough Scenarios
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {manualDoneCount}/{MANUAL_SCENARIOS.length} verified
              </span>
            </div>

            <ul className="space-y-2">
              {MANUAL_SCENARIOS.map((label, idx) => {
                const checked = Boolean(manualChecked[idx]);
                return (
                  <li key={idx}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-800/80 bg-slate-950/35 px-4 py-2.5 text-xs transition-colors hover:border-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setManualChecked((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 accent-violet-500 shrink-0"
                      />
                      <span className={checked ? 'text-slate-500 line-through' : 'text-slate-300'}>
                        {label}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
