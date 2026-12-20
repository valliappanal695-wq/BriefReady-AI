import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Gamepad2,
  HelpCircle,
  ListChecks,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';

interface AboutViewProps {
  onStartReview: () => void;
  onOpenChallenge: () => void;
}

export function AboutView({ onStartReview, onOpenChallenge }: AboutViewProps) {
  return (
    <div className="space-y-10 animate-view-in">
      {/* Problem Statement Hero */}
      <div className="rounded-3xl border border-slate-800/90 ambient-hero-glow bg-[#0B1224] p-7 sm:p-10">
        <p className="text-xs font-semibold tracking-wider text-violet-300 uppercase">
          About BriefReady
        </p>
        <h1 className="font-display mt-3 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Converting unclear client project requests into clear, structured, and actionable project briefs.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
          Clients often send incomplete, vague, or scattered requirements through emails and chat messages. BriefReady bridges the gap so you can review facts honestly, catch hidden risks before quoting, and start projects with clear expectations.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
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
            onClick={onOpenChallenge}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer min-h-[44px]"
          >
            <Gamepad2 className="h-4 w-4" aria-hidden="true" />
            Play Quick Challenge
          </button>
        </div>
      </div>

      {/* Who Uses BriefReady */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white">Who It Helps</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: 'Freelancers', desc: 'Avoid unpaid scope creep by spotting vague requests before quoting.' },
            { title: 'Small Teams', desc: 'Align developers and designers around one verified project brief.' },
            { title: 'Project Managers', desc: 'Turn messy discovery emails into structured scopes and follow-ups.' },
            { title: 'Student Teams', desc: 'Translate assignment prompts or stakeholder notes into clear tasks.' },
          ].map((group) => (
            <div
              key={group.title}
              className="rounded-2xl border border-slate-700/70 dark-card-soft p-5"
            >
              <Users className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <h3 className="font-display mt-3 text-base font-bold text-white">{group.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{group.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white">Core Platform Features</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            {
              title: 'Confirmed, Unclear & Missing Intelligence',
              desc: 'Separates explicit requirements from ambiguous wording and absent details, quoting the original client text directly as verifiable evidence.',
              Icon: CheckCircle2,
              tone: 'text-emerald-300 bg-emerald-500/15 ring-emerald-500/30',
            },
            {
              title: 'White Online Brief Editor',
              desc: 'Edit Project Overview, Objectives, Target Audience, Scope, Requirements, Deliverables, Missing Info, and Deadlines on a clean printable document.',
              Icon: FileText,
              tone: 'text-violet-300 bg-violet-500/15 ring-violet-500/30',
            },
            {
              title: 'Separate Progress Tracking',
              desc: 'Keeps Requirement Completeness and Deliverable Task Completion clearly separated so you never confuse scoping clarity with execution progress.',
              Icon: ListChecks,
              tone: 'text-blue-300 bg-blue-500/15 ring-blue-500/30',
            },
            {
              title: 'Prioritised Client Questions',
              desc: 'Generates practical clarification questions organised into High, Medium, and Low priority with one-click copy buttons ready for email.',
              Icon: MessageSquare,
              tone: 'text-amber-300 bg-amber-500/15 ring-amber-500/30',
            },
          ].map((feat) => {
            const Icon = feat.Icon;
            return (
              <div
                key={feat.title}
                className="flex items-start gap-4 rounded-2xl border border-slate-700/70 dark-card p-6"
              >
                <span className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 shrink-0 ${feat.tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-white">{feat.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Honest AI Rules & Privacy */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-700/70 dark-card p-6">
          <h2 className="font-display text-base font-bold text-white">
            Core AI Principles
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Never invents confirmed requirements, budgets, or deadlines.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Marks unknown brief details clearly as &ldquo;To Be Confirmed&rdquo;.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <HelpCircle className="mt-0.5 h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
              <span>Flags suggested deliverables as &ldquo;Needs client approval&rdquo;.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-700/70 dark-card p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-violet-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-white">
              Privacy &amp; Architecture
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            All Gemini AI calls execute through a protected server-side endpoint using environment variables so API keys never reach the browser. BriefReady requires no sign-in and processes project text statelessly without saving client requests to a database.
          </p>
          <button
            type="button"
            onClick={onStartReview}
            className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 hover:text-white cursor-pointer"
          >
            Try a live analysis
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
