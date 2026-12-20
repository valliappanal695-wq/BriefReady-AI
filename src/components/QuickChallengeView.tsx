import { useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Gamepad2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CHALLENGE_QUESTIONS, scoreChallengeAnswers } from '../data/challenge';

interface QuickChallengeViewProps {
  onStartReview: () => void;
}

const CATEGORY_STYLE = {
  Confirmed: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
  Unclear: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
  Missing: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
};

export function QuickChallengeView({ onStartReview }: QuickChallengeViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);

  const totalQuestions = CHALLENGE_QUESTIONS.length;
  const currentQuestion = CHALLENGE_QUESTIONS[currentIndex];
  const currentChoice = selectedAnswers[currentQuestion.id];
  const hasAnswered = currentChoice !== undefined;
  const isCorrect = hasAnswered && currentChoice === currentQuestion.correctIndex;

  const score = scoreChallengeAnswers(CHALLENGE_QUESTIONS, selectedAnswers);
  const progressPct = finished
    ? 100
    : Math.round(((currentIndex + (hasAnswered ? 1 : 0)) / totalQuestions) * 100);

  function selectOption(optionIndex: number) {
    if (hasAnswered) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIndex,
    }));
  }

  function handleNext() {
    if (currentIndex + 1 < totalQuestions) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setFinished(true);
    }
  }

  function handlePlayAgain() {
    setCurrentIndex(0);
    setSelectedAnswers({});
    setFinished(false);
  }

  if (finished) {
    let feedbackTitle = 'Good Effort — Keep Sharpening!';
    let feedbackBody =
      'Review the explanations below to spot vague wording and hidden gaps faster on your next client project.';
    if (score.percentage === 100) {
      feedbackTitle = 'Perfect Score — Brief Master!';
      feedbackBody =
        'You caught every confirmed fact, vague phrase, and missing decision. You are ready to scope projects with confidence.';
    } else if (score.percentage >= 80) {
      feedbackTitle = 'Sharp Eye for Requirements!';
      feedbackBody =
        'You spotted nearly every hidden scope gap. That habit saves hours of rework and awkward client surprises.';
    }

    return (
      <div className="mx-auto max-w-3xl space-y-6 animate-view-in">
        <div className="overflow-hidden rounded-3xl border border-violet-500/35 dark-card ambient-hero-glow p-7 text-center sm:p-10">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-lg">
            <Award className="h-8 w-8" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-semibold tracking-wider text-violet-300 uppercase">
            BriefReady Quick Challenge Complete
          </p>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {feedbackTitle}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-300">
            {feedbackBody}
          </p>

          <div className="mx-auto mt-7 grid max-w-md grid-cols-3 divide-x divide-slate-800 rounded-2xl border border-slate-800 bg-slate-950/60">
            <div className="py-4">
              <p className="text-xs text-slate-400">Score</p>
              <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {score.correct}/{score.total}
              </p>
            </div>
            <div className="py-4">
              <p className="text-xs text-slate-400">Accuracy</p>
              <p className="mt-1 font-mono text-2xl font-bold text-violet-300 tabular-nums">
                {score.percentage}%
              </p>
            </div>
            <div className="py-4">
              <p className="text-xs text-slate-400">Missed</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-300 tabular-nums">
                {score.total - score.correct}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 transition-all cursor-pointer min-h-[44px]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Play Again
            </button>
            <button
              type="button"
              onClick={onStartReview}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-3 text-sm font-medium text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer min-h-[44px]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Start a Real Review
            </button>
          </div>
        </div>

        {/* Review Summary */}
        <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
          <div className="border-b border-slate-800/80 px-6 py-4">
            <h2 className="font-display text-base font-bold text-white">Question Review</h2>
          </div>
          <ul className="divide-y divide-slate-800/80">
            {CHALLENGE_QUESTIONS.map((q, idx) => {
              const userRight = selectedAnswers[q.id] === q.correctIndex;
              return (
                <li key={q.id} className="px-6 py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">
                      {idx + 1}. {q.scenarioLabel}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        userRight ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {userRight ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {userRight ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-400">{q.explanation}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-view-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-violet-400">
            <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
            Interactive Mini-Game
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            BriefReady Quick Challenge
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Spot the Missing Requirement — practice separating Confirmed, Unclear, and Missing details.
          </p>
        </div>

        <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2 text-right shrink-0">
          <p className="text-[11px] font-medium text-slate-400">Current Score</p>
          <p className="font-mono text-lg font-bold text-violet-300 tabular-nums">
            {score.correct} / {totalQuestions}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-medium text-slate-300 tabular-nums">
            Question {currentIndex + 1} of {totalQuestions}
          </span>
          <span className="font-mono tabular-nums">{progressPct}%</span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Quick Challenge progress"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-indigo-500 to-blue-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div
        key={currentQuestion.id}
        className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card animate-view-in"
      >
        <div className="border-b border-slate-800/80 bg-slate-900/60 px-6 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">
              Scenario: {currentQuestion.scenarioLabel}
            </span>
            <span
              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${CATEGORY_STYLE[currentQuestion.category]}`}
            >
              Focus: {currentQuestion.category}
            </span>
          </div>

          <blockquote className="mt-4 rounded-xl border border-slate-700/70 bg-[#080F20] px-4 py-3.5 text-sm italic leading-relaxed text-slate-200">
            {currentQuestion.clientExcerpt}
          </blockquote>

          <h2 className="font-display mt-5 text-lg font-bold text-white">
            {currentQuestion.prompt}
          </h2>
        </div>

        <div className="space-y-3 p-6 sm:p-8">
          {currentQuestion.options.map((option, idx) => {
            const isSelected = currentChoice === idx;
            const isRightOption = idx === currentQuestion.correctIndex;

            let optionClasses =
              'border-slate-700/80 bg-slate-900/60 text-slate-200 hover:border-violet-500/60 hover:bg-slate-800/80';

            if (hasAnswered) {
              if (isRightOption) {
                optionClasses =
                  'border-emerald-500/60 bg-emerald-500/15 text-emerald-100';
              } else if (isSelected && !isRightOption) {
                optionClasses =
                  'border-rose-500/60 bg-rose-500/15 text-rose-100';
              } else {
                optionClasses =
                  'border-slate-800 bg-slate-950/40 text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={hasAnswered}
                onClick={() => selectOption(idx)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm font-medium transition-all duration-150 disabled:cursor-default cursor-pointer min-h-[50px] ${optionClasses}`}
              >
                <span className="flex items-start gap-3">
                  <span className="font-mono text-xs font-bold opacity-70 mt-0.5 tabular-nums shrink-0">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>{option}</span>
                </span>

                {hasAnswered && isRightOption && (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
                )}
                {hasAnswered && isSelected && !isRightOption && (
                  <XCircle className="h-5 w-5 text-rose-400 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}

          {hasAnswered && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-4 rounded-xl border p-4 text-sm animate-view-in ${
                isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-100'
              }`}
            >
              <p className="font-semibold flex items-center gap-1.5">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                    Correct! Great catch.
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-300 shrink-0" aria-hidden="true" />
                    Not quite — look closely at what was actually stated.
                  </>
                )}
              </p>
              <p className="mt-1.5 leading-relaxed text-slate-200">
                {currentQuestion.explanation}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-4">
            <button
              type="button"
              onClick={handlePlayAgain}
              className="text-xs font-medium text-slate-400 transition-colors hover:text-white cursor-pointer"
            >
              Restart Quiz
            </button>

            <button
              type="button"
              disabled={!hasAnswered}
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:from-violet-500 hover:via-indigo-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer min-h-[42px]"
            >
              {currentIndex + 1 < totalQuestions ? 'Next Question' : 'See Final Score'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
