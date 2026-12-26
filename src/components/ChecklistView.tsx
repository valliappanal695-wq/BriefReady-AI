import { useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ChecklistItem } from '../types/brief';
import { formatChecklistAsText } from '../utils/formatting';
import { CopyButton } from './CopyButton';

type ChecklistFilter = 'all' | 'confirmed' | 'approval' | 'remaining' | 'completed';

interface ChecklistViewProps {
  checklist: ChecklistItem[];
  onUpdateChecklist: (items: ChecklistItem[]) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

export function ChecklistView({
  checklist,
  onUpdateChecklist,
  onNotify,
}: ChecklistViewProps) {
  const [filter, setFilter] = useState<ChecklistFilter>('all');
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskApproval, setNewTaskApproval] = useState(false);
  const [editing, setEditing] = useState<{
    id: string;
    text: string;
    notes: string;
    needsClientApproval: boolean;
  } | null>(null);

  const completedCount = checklist.filter((item) => item.completed).length;
  const totalCount = checklist.length;
  const pendingCount = Math.max(0, totalCount - completedCount);
  const approvalCount = checklist.filter((item) => item.needsClientApproval).length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredItems = checklist.filter((item) => {
    if (filter === 'confirmed') return !item.needsClientApproval;
    if (filter === 'approval') return item.needsClientApproval;
    if (filter === 'remaining') return !item.completed;
    if (filter === 'completed') return item.completed;
    return true;
  });

  function toggleCompleted(id: string) {
    onUpdateChecklist(
      checklist.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  }

  function addTask() {
    const cleaned = newTaskText.trim();
    if (!cleaned) {
      onNotify('Enter a task or deliverable description first.', 'error');
      return;
    }
    const newItem: ChecklistItem = {
      id: `task-${Date.now()}`,
      text: cleaned,
      completed: false,
      needsClientApproval: newTaskApproval,
      sourceQuote: '',
      notes: newTaskApproval ? 'Suggested addition pending client confirmation.' : '',
    };
    onUpdateChecklist([...checklist, newItem]);
    setNewTaskText('');
    setNewTaskApproval(false);
    onNotify('Checklist item added.', 'success');
  }

  function saveEdit() {
    if (!editing) return;
    if (!editing.text.trim()) {
      onNotify('Task description cannot be empty.', 'error');
      return;
    }
    onUpdateChecklist(
      checklist.map((item) =>
        item.id === editing.id
          ? {
              ...item,
              text: editing.text.trim(),
              notes: editing.notes.trim(),
              needsClientApproval: editing.needsClientApproval,
            }
          : item
      )
    );
    setEditing(null);
    onNotify('Checklist item updated.', 'success');
  }

  function deleteItem(id: string) {
    onUpdateChecklist(checklist.filter((item) => item.id !== id));
    onNotify('Checklist item removed.', 'success');
  }

  return (
    <section id="section-checklist" aria-labelledby="checklist-heading" className="space-y-5 scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-violet-400">
            Step 4 · Actionable Scope
          </p>
          <h2 id="checklist-heading" className="font-display mt-1 text-2xl font-bold tracking-tight text-white">
            Deliverables Checklist
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Interactive task cards based on confirmed requirements. Suggested items are flagged for client approval.
          </p>
        </div>

        <CopyButton
          text={formatChecklistAsText(checklist)}
          label="Copy Checklist"
          theme="dark"
          onCopied={() => onNotify('Deliverables checklist copied to clipboard.', 'success')}
          onCopyError={() => onNotify('Could not copy automatically.', 'error')}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-700/70 dark-card">
        {/* Progress & Filter Header */}
        <div className="flex flex-col gap-4 border-b border-slate-800/80 bg-slate-900/60 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5 flex-1 max-w-md">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-white tabular-nums">
                {completedCount} completed · {pendingCount} pending
              </span>
              <span className="font-mono text-xs font-semibold text-violet-300 tabular-nums">
                {completedCount}/{totalCount} ({progressPct}%)
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Checklist completion progress"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-indigo-400 to-violet-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {approvalCount > 0 && (
              <p className="text-xs font-medium text-amber-300/90 tabular-nums">
                {approvalCount} {approvalCount === 1 ? 'task needs' : 'tasks need'} client approval before starting
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter checklist items"
            className="flex flex-wrap items-center gap-0.5 rounded-xl border border-slate-800 bg-slate-950/60 p-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'confirmed', label: 'Confirmed' },
                { id: 'approval', label: 'Needs Approval' },
                { id: 'remaining', label: 'Remaining' },
                { id: 'completed', label: 'Done' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  filter === opt.id
                    ? 'bg-slate-800 text-white ring-1 ring-white/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Attractive Task Cards */}
        <div className="p-5 sm:p-6">
          {filteredItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              No checklist items match this filter.
            </p>
          ) : (
            <ul className="space-y-3">
              {filteredItems.map((item) => {
                const isEditingThis = editing?.id === item.id;

                if (isEditingThis && editing) {
                  return (
                    <li
                      key={item.id}
                      className="space-y-3 rounded-xl border border-violet-500/40 bg-slate-900/90 p-4"
                    >
                      <div>
                        <label
                          htmlFor={`task-edit-${item.id}`}
                          className="block text-xs font-medium text-slate-300"
                        >
                          Task or deliverable
                        </label>
                        <input
                          id={`task-edit-${item.id}`}
                          type="text"
                          value={editing.text}
                          onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`task-note-${item.id}`}
                          className="block text-xs font-medium text-slate-300"
                        >
                          Notes (optional)
                        </label>
                        <input
                          id={`task-note-${item.id}`}
                          type="text"
                          value={editing.notes}
                          onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editing.needsClientApproval}
                          onChange={(e) =>
                            setEditing({ ...editing, needsClientApproval: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-violet-500 focus:ring-violet-500"
                        />
                        Mark as &ldquo;Needs client approval&rdquo;
                      </label>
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
                    </li>
                  );
                }

                return (
                  <li
                    key={item.id}
                    className={`group flex items-start justify-between gap-4 rounded-xl border p-4 transition-all duration-150 ${
                      item.completed
                        ? 'border-slate-800/80 bg-slate-950/40 opacity-80'
                        : 'border-slate-700/60 bg-slate-900/60 hover:border-violet-500/40 hover:bg-slate-900/90'
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <input
                        id={`check-${item.id}`}
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => toggleCompleted(item.id)}
                        className="mt-0.5 h-5 w-5 sm:h-4 sm:w-4 rounded border-slate-600 bg-slate-950 accent-violet-500 focus:ring-violet-500 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <label
                          htmlFor={`check-${item.id}`}
                          className={`block cursor-pointer text-sm font-medium leading-snug ${
                            item.completed ? 'text-slate-500 line-through' : 'text-slate-100'
                          }`}
                        >
                          {item.text}
                        </label>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          {item.needsClientApproval ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-medium text-amber-300">
                              <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Needs client approval
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-300">
                              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                              Confirmed
                            </span>
                          )}
                          {item.notes && (
                            <span className="text-slate-400">{item.notes}</span>
                          )}
                        </div>

                        {item.sourceQuote && !item.needsClientApproval && (
                          <p className="text-xs italic text-slate-500">
                            Evidence: &ldquo;{item.sourceQuote}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 no-print opacity-100 sm:opacity-60 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            id: item.id,
                            text: item.text,
                            notes: item.notes,
                            needsClientApproval: item.needsClientApproval,
                          })
                        }
                        aria-label={`Edit task: ${item.text}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        aria-label={`Delete task: ${item.text}`}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Add Task Footer */}
        <div className="border-t border-slate-800/80 bg-slate-950/50 px-5 py-4 sm:px-6 no-print">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              placeholder="Add a custom task or deliverable..."
              aria-label="New checklist task"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addTask();
              }}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none min-h-[42px]"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={newTaskApproval}
                onChange={(e) => setNewTaskApproval(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-amber-500 focus:ring-amber-500"
              />
              Needs approval
            </label>
            <button
              type="button"
              onClick={addTask}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white transition-all hover:from-violet-500 hover:to-blue-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Task
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
