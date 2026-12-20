import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Info,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ClientQuestion, QuestionPriority } from '../types/brief';
import { formatQuestionsAsText } from '../utils/formatting';
import { CopyButton } from './CopyButton';

interface QuestionsViewProps {
  questions: ClientQuestion[];
  onUpdateQuestions: (items: ClientQuestion[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const PRIORITY_GROUPS: Array<{
  key: QuestionPriority;
  title: string;
  label: string;
  description: string;
  borderClass: string;
  headerClass: string;
  badgeClass: string;
  countClass: string;
  Icon: typeof AlertCircle;
}> = [
  {
    key: 'high',
    title: 'High Priority',
    label: 'High',
    description: 'Ask before quoting or starting work — affects scope, budget, or deadlines.',
    borderClass: 'border-rose-500/30',
    headerClass: 'bg-gradient-to-r from-rose-500/[0.12] to-transparent border-slate-800/80',
    badgeClass: 'border-rose-500/30 bg-rose-500/15 text-rose-300',
    countClass: 'text-rose-300',
    Icon: AlertCircle,
  },
  {
    key: 'medium',
    title: 'Medium Priority',
    label: 'Medium',
    description: 'Clarify during kickoff — affects design, content, or integrations.',
    borderClass: 'border-amber-500/30',
    headerClass: 'bg-gradient-to-r from-amber-500/[0.12] to-transparent border-slate-800/80',
    badgeClass: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
    countClass: 'text-amber-300',
    Icon: AlertTriangle,
  },
  {
    key: 'low',
    title: 'Low Priority',
    label: 'Low',
    description: 'Helpful refinements for polish, handover, or future phases.',
    borderClass: 'border-blue-500/30',
    headerClass: 'bg-gradient-to-r from-blue-500/[0.12] to-transparent border-slate-800/80',
    badgeClass: 'border-blue-500/30 bg-blue-500/15 text-blue-300',
    countClass: 'text-blue-300',
    Icon: Info,
  },
];

export function QuestionsView({
  questions,
  onUpdateQuestions,
  onNotify,
}: QuestionsViewProps) {
  const [editing, setEditing] = useState<ClientQuestion | null>(null);
  const [addingFor, setAddingFor] = useState<QuestionPriority | null>(null);
  const [newQuestion, setNewQuestion] = useState('');
  const [newReason, setNewReason] = useState('');

  function saveEdit() {
    if (!editing) return;
    if (!editing.question.trim()) {
      onNotify('Question text cannot be empty.', 'error');
      return;
    }
    onUpdateQuestions(
      questions.map((q) =>
        q.id === editing.id
          ? {
              ...q,
              question: editing.question.trim(),
              reason: editing.reason.trim(),
              priority: editing.priority,
            }
          : q
      )
    );
    setEditing(null);
    onNotify('Client question updated.', 'success');
  }

  function addQuestion(priority: QuestionPriority) {
    if (!newQuestion.trim()) {
      onNotify('Please enter a question to add.', 'error');
      return;
    }
    const created: ClientQuestion = {
      id: `q-${Date.now()}`,
      priority,
      question: newQuestion.trim(),
      reason: newReason.trim(),
    };
    onUpdateQuestions([...questions, created]);
    setNewQuestion('');
    setNewReason('');
    setAddingFor(null);
    onNotify('Client question added.', 'success');
  }

  function deleteQuestion(id: string) {
    onUpdateQuestions(questions.filter((q) => q.id !== id));
    onNotify('Client question removed.', 'success');
  }

  return (
    <section id="section-questions" aria-labelledby="questions-heading" className="space-y-5 scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Step 5 · Client Follow-Up
          </p>
          <h2 id="questions-heading" className="font-display mt-1 text-2xl font-bold tracking-tight text-white">
            Client Questions
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Prioritised clarification questions ready to copy straight into your next email or message.
          </p>
        </div>

        <CopyButton
          text={formatQuestionsAsText(questions)}
          label="Copy All Questions"
          theme="dark"
          onCopied={() => onNotify('All client questions copied to clipboard.', 'success')}
          onCopyError={() => onNotify('Could not copy automatically.', 'error')}
        />
      </div>

      <div className="space-y-5">
        {PRIORITY_GROUPS.map((group) => {
          const items = questions.filter((q) => q.priority === group.key);
          const isAdding = addingFor === group.key;
          const GroupIcon = group.Icon;

          return (
            <div
              key={group.key}
              className={`overflow-hidden rounded-2xl border dark-card ${group.borderClass}`}
            >
              <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${group.headerClass}`}>
                <div className="flex items-start gap-3">
                  <GroupIcon className={`mt-0.5 h-5 w-5 shrink-0 ${group.countClass}`} aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      {group.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">{group.description}</p>
                  </div>
                </div>
                <span className={`font-mono text-xs font-bold tabular-nums ${group.countClass}`}>
                  {String(items.length).padStart(2, '0')} {items.length === 1 ? 'question' : 'questions'}
                </span>
              </div>

              <div className="divide-y divide-slate-800/80">
                {items.length === 0 ? (
                  <p className="px-6 py-5 text-sm text-slate-400">
                    No {group.title.toLowerCase()} questions listed.
                  </p>
                ) : (
                  items.map((item, idx) => {
                    const isEditingThis = editing?.id === item.id;

                    if (isEditingThis && editing) {
                      return (
                        <div key={item.id} className="space-y-3 bg-slate-900/80 px-6 py-4">
                          <div>
                            <label
                              htmlFor={`q-text-${item.id}`}
                              className="block text-xs font-medium text-slate-300"
                            >
                              Question
                            </label>
                            <textarea
                              id={`q-text-${item.id}`}
                              rows={2}
                              value={editing.question}
                              onChange={(e) =>
                                setEditing({ ...editing, question: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                              <label
                                htmlFor={`q-reason-${item.id}`}
                                className="block text-xs font-medium text-slate-300"
                              >
                                Why it matters
                              </label>
                              <input
                                id={`q-reason-${item.id}`}
                                type="text"
                                value={editing.reason}
                                onChange={(e) =>
                                  setEditing({ ...editing, reason: e.target.value })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`q-priority-${item.id}`}
                                className="block text-xs font-medium text-slate-300"
                              >
                                Priority
                              </label>
                              <select
                                id={`q-priority-${item.id}`}
                                value={editing.priority}
                                onChange={(e) =>
                                  setEditing({
                                    ...editing,
                                    priority: e.target.value as QuestionPriority,
                                  })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                              >
                                <option value="high">High Priority</option>
                                <option value="medium">Medium Priority</option>
                                <option value="low">Low Priority</option>
                              </select>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Cancel
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        className="group flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-slate-800/35 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <span className="mt-0.5 font-mono text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <p className="text-sm font-medium leading-relaxed text-slate-100">
                              {item.question}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 font-semibold ${group.badgeClass}`}
                              >
                                {group.label} Priority
                              </span>
                              {item.reason && (
                                <span className="text-slate-400">{item.reason}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 pl-7 sm:pl-0 shrink-0 no-print">
                          <CopyButton
                            text={item.question}
                            label="Copy"
                            variant="subtle"
                            theme="dark"
                            onCopied={() => onNotify('Question copied to clipboard.', 'success')}
                            onCopyError={() => onNotify('Could not copy automatically.', 'error')}
                          />
                          <button
                            type="button"
                            onClick={() => setEditing(item)}
                            aria-label={`Edit question ${idx + 1}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteQuestion(item.id)}
                            aria-label={`Delete question ${idx + 1}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-slate-800/80 bg-slate-950/35 px-6 py-3 no-print">
                {isAdding ? (
                  <div className="space-y-2.5">
                    <textarea
                      rows={2}
                      placeholder="Write a clarification question for the client..."
                      aria-label={`New ${group.title} question`}
                      value={newQuestion}
                      onChange={(e) => setNewQuestion(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Why this matters (optional)"
                      aria-label={`Reason for new ${group.title} question`}
                      value={newReason}
                      onChange={(e) => setNewReason(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addQuestion(group.key)}
                        className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:from-violet-500 hover:to-blue-500 cursor-pointer"
                      >
                        Add Question
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingFor(null);
                          setNewQuestion('');
                          setNewReason('');
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingFor(group.key)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-violet-300 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add {group.title} question
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
