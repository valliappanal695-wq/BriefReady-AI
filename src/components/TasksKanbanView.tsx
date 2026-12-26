import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BriefAnalysisResult,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '../types/brief';
import {
  calculateKanbanMetrics,
  isTaskOverdue,
  normalizeKeyText,
} from '../utils/metrics';

interface TasksKanbanViewProps {
  result: BriefAnalysisResult;
  tasks: ProjectTask[];
  onUpdateTasks: (nextTasks: ProjectTask[], activityMsg?: string) => void;
  onSyncChecklist: () => void;
  onToggleTaskComplete: (taskId: string, completed: boolean) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

const COLUMNS: Array<{
  id: TaskStatus;
  title: string;
  accent: string;
  headerBg: string;
}> = [
  { id: 'todo', title: 'To Do', accent: 'text-slate-200', headerBg: 'bg-slate-800/70' },
  { id: 'in_progress', title: 'In Progress', accent: 'text-cyan-300', headerBg: 'bg-cyan-500/15' },
  { id: 'review', title: 'Review', accent: 'text-amber-300', headerBg: 'bg-amber-500/15' },
  { id: 'completed', title: 'Completed', accent: 'text-emerald-300', headerBg: 'bg-emerald-500/15' },
];

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  critical: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  high: 'border-orange-500/40 bg-orange-500/15 text-orange-200',
  medium: 'border-cyan-500/35 bg-cyan-500/12 text-cyan-200',
  low: 'border-slate-600 bg-slate-800 text-slate-300',
};

const COLUMN_ORDER: TaskStatus[] = ['todo', 'in_progress', 'review', 'completed'];

export function TasksKanbanView({
  result,
  tasks,
  onUpdateTasks,
  onSyncChecklist,
  onToggleTaskComplete,
  onNotify,
}: TasksKanbanViewProps) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<TaskStatus | null>(null);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'overdue' | TaskPriority>('all');

  // Add / Edit task state
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>('medium');
  const [draftDeadline, setDraftDeadline] = useState('');
  const [draftStatus, setDraftStatus] = useState<TaskStatus>('todo');
  const [draftApproval, setDraftApproval] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const metrics = calculateKanbanMetrics(tasks);
  const linkedChecklistIds = new Set(
    tasks.map((t) => t.linkedChecklistId).filter((id): id is string => Boolean(id))
  );
  const unsyncedChecklistCount = result.checklist.filter(
    (c) => !linkedChecklistIds.has(c.id)
  ).length;

  const filteredTasks = tasks.filter((task) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !task.title.toLowerCase().includes(q) &&
      !task.description.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (priorityFilter === 'overdue') return isTaskOverdue(task);
    if (priorityFilter !== 'all') return task.priority === priorityFilter;
    return true;
  });

  function openNewTaskForm() {
    setEditingTaskId(null);
    setDraftTitle('');
    setDraftDesc('');
    setDraftPriority('medium');
    setDraftDeadline('');
    setDraftStatus('todo');
    setDraftApproval(false);
    setShowAddForm(true);
  }

  function startEditTask(task: ProjectTask) {
    setShowAddForm(false);
    setEditingTaskId(task.id);
    setDraftTitle(task.title);
    setDraftDesc(task.description);
    setDraftPriority(task.priority);
    setDraftDeadline(task.deadline);
    setDraftStatus(task.status);
    setDraftApproval(Boolean(task.needsClientApproval));
  }

  function saveNewTask() {
    const title = draftTitle.trim();
    if (!title) {
      onNotify('Please enter a task title.', 'error');
      return;
    }
    const norm = normalizeKeyText(title);
    if (tasks.some((t) => normalizeKeyText(t.title) === norm)) {
      onNotify('A task with that title already exists in this project.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    const newTask: ProjectTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      description: draftDesc.trim(),
      priority: draftPriority,
      deadline: draftDeadline,
      status: draftStatus,
      source: 'manual',
      needsClientApproval: draftApproval,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onUpdateTasks([newTask, ...tasks], `Added task "${title}"`);
    setShowAddForm(false);
    onNotify('Task created.', 'success');
  }

  function saveEditedTask() {
    if (!editingTaskId) return;
    const title = draftTitle.trim();
    if (!title) {
      onNotify('Task title cannot be empty.', 'error');
      return;
    }
    const prevTask = tasks.find((t) => t.id === editingTaskId);
    const nowIso = new Date().toISOString();
    const updated = tasks.map((t) =>
      t.id === editingTaskId
        ? {
            ...t,
            title,
            description: draftDesc.trim(),
            priority: draftPriority,
            deadline: draftDeadline,
            status: draftStatus,
            needsClientApproval: draftApproval,
            updatedAt: nowIso,
          }
        : t
    );
    onUpdateTasks(updated, `Updated task "${title}"`);
    if (prevTask && prevTask.status !== draftStatus && prevTask.linkedChecklistId) {
      onToggleTaskComplete(editingTaskId, draftStatus === 'completed');
    }
    setEditingTaskId(null);
    onNotify('Task updated.', 'success');
  }

  function deleteTask(task: ProjectTask) {
    onUpdateTasks(
      tasks.filter((t) => t.id !== task.id),
      `Deleted task "${task.title}"`
    );
    onNotify('Task removed.', 'success');
  }

  function moveTask(taskId: string, targetStatus: TaskStatus) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.status === targetStatus) return;
    if (targetStatus === 'completed' || task.status === 'completed') {
      onToggleTaskComplete(taskId, targetStatus === 'completed');
      return;
    }
    const nowIso = new Date().toISOString();
    onUpdateTasks(
      tasks.map((t) =>
        t.id === taskId ? { ...t, status: targetStatus, updatedAt: nowIso } : t
      ),
      `Moved "${task.title}" to ${COLUMNS.find((c) => c.id === targetStatus)?.title}`
    );
  }

  async function generateAiTasks() {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const existingTitles = [
        ...tasks.map((t) => t.title),
        ...result.checklist.map((c) => c.text),
      ];
      const res = await fetch('/api/tasks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectTitle: result.projectTitle,
          confirmed: result.confirmed,
          deliverables: result.brief.expectedDeliverables,
          existingTitles,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as {
        tasks?: ProjectTask[];
        error?: string;
      } | null;

      if (!res.ok || !data?.tasks) {
        throw new Error(data?.error || 'Could not generate tasks right now.');
      }

      const existingNorms = new Set(tasks.map((t) => normalizeKeyText(t.title)));
      const uniqueNew = data.tasks.filter((t) => {
        const key = normalizeKeyText(t.title);
        if (existingNorms.has(key)) return false;
        existingNorms.add(key);
        return true;
      });

      if (uniqueNew.length === 0) {
        onNotify('No additional unique tasks were found.', 'success');
        return;
      }

      onUpdateTasks(
        [...uniqueNew, ...tasks],
        `AI generated ${uniqueNew.length} tasks from confirmed requirements`
      );
      onNotify(`Added ${uniqueNew.length} AI-generated tasks.`, 'success');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAiError('Task generation timed out. Please retry.');
      } else {
        setAiError(err instanceof Error ? err.message : 'Unable to generate tasks.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-7 animate-view-in">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-cyan-400">
            Feature 3 · AI Task Generation &amp; Kanban Board
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-white">
            Tasks &amp; Kanban Board
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Generate tasks from confirmed requirements, organize work across 4 Kanban stages, track overdue deadlines, and sync directly with your Deliverables Checklist without duplicates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={aiLoading}
            onClick={() => void generateAiTasks()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-violet-500 hover:to-cyan-500 disabled:opacity-50 cursor-pointer min-h-[42px]"
          >
            {aiLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                AI Generate Tasks
              </>
            )}
          </button>

          {unsyncedChecklistCount > 0 && (
            <button
              type="button"
              onClick={onSyncChecklist}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/12 px-4 py-2.5 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/20 cursor-pointer min-h-[42px]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Sync Checklist ({unsyncedChecklistCount})
            </button>
          )}

          <button
            type="button"
            onClick={openNewTaskForm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer min-h-[42px]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Task
          </button>
        </div>
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-2xl border border-slate-700/70 dark-card p-4">
          <p className="text-xs text-slate-400">Total Tasks</p>
          <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">{metrics.total}</p>
        </div>
        <div className="rounded-2xl border border-cyan-500/30 dark-card p-4">
          <p className="text-xs text-cyan-300">In Progress</p>
          <p className="mt-1 font-mono text-2xl font-bold text-cyan-200 tabular-nums">{metrics.inProgress}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/30 dark-card p-4">
          <p className="text-xs text-amber-300">In Review</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-200 tabular-nums">{metrics.review}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/30 dark-card p-4">
          <p className="text-xs text-emerald-300">Completed</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {metrics.completed} <span className="text-xs font-normal text-slate-400">({metrics.completionPct}%)</span>
          </p>
        </div>
        <div
          className={`rounded-2xl border p-4 ${
            metrics.overdue > 0 ? 'border-rose-500/50 bg-rose-500/10' : 'border-slate-700/70 dark-card'
          }`}
        >
          <p className={`text-xs ${metrics.overdue > 0 ? 'text-rose-300 font-semibold' : 'text-slate-400'}`}>
            Overdue
          </p>
          <p className={`mt-1 font-mono text-2xl font-bold tabular-nums ${metrics.overdue > 0 ? 'text-rose-300' : 'text-slate-300'}`}>
            {metrics.overdue}
          </p>
        </div>
      </div>

      {aiError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          <span>{aiError}</span>
          <button
            type="button"
            onClick={() => void generateAiTasks()}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="w-full rounded-xl border border-slate-700/80 bg-slate-900/70 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none min-h-[38px]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1">
          {(['all', 'overdue', 'critical', 'high', 'medium', 'low'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setPriorityFilter(f)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize cursor-pointer transition-colors ${
                priorityFilter === f
                  ? 'bg-slate-800 text-white ring-1 ring-white/10'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f === 'overdue' ? `Overdue (${metrics.overdue})` : f}
            </button>
          ))}
        </div>
      </div>

      {/* Add / Edit Task Form */}
      {(showAddForm || editingTaskId) && (
        <div className="rounded-2xl border border-cyan-500/40 dark-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white">
              {editingTaskId ? 'Edit Task' : 'Create New Task'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setEditingTaskId(null);
              }}
              aria-label="Close task form"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label htmlFor="task-title-input" className="block text-xs font-semibold text-slate-300 mb-1">
                Task title
              </label>
              <input
                id="task-title-input"
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g., Implement checkout confirmation page"
                className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="task-desc-input" className="block text-xs font-semibold text-slate-300 mb-1">
                Description
              </label>
              <textarea
                id="task-desc-input"
                rows={2}
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
                placeholder="Brief details or acceptance criteria..."
                className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="task-priority-select" className="block text-xs font-semibold text-slate-300 mb-1">
                Priority
              </label>
              <select
                id="task-priority-select"
                value={draftPriority}
                onChange={(e) => setDraftPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-status-select" className="block text-xs font-semibold text-slate-300 mb-1">
                Status column
              </label>
              <select
                id="task-status-select"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                {COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-deadline-input" className="block text-xs font-semibold text-slate-300 mb-1">
                Deadline (optional)
              </label>
              <input
                id="task-deadline-input"
                type="date"
                value={draftDeadline}
                onChange={(e) => setDraftDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#080F20] px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftApproval}
                  onChange={(e) => setDraftApproval(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 accent-amber-500"
                />
                <span>Needs client approval before starting</span>
              </label>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={editingTaskId ? saveEditedTask : saveNewTask}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer min-h-[38px]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {editingTaskId ? 'Save Changes' : 'Create Task'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                setEditingTaskId(null);
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 cursor-pointer min-h-[38px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* 4-Column Kanban Board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
        {COLUMNS.map((col, colIdx) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.id);
          const isDropTarget = dropColumn === col.id;

          return (
            <section
              key={col.id}
              aria-label={`${col.title} column`}
              onDragOver={(e) => {
                e.preventDefault();
                setDropColumn(col.id);
              }}
              onDragLeave={() => {
                if (dropColumn === col.id) setDropColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const droppedId = e.dataTransfer.getData('text/plain') || draggedTaskId;
                setDropColumn(null);
                setDraggedTaskId(null);
                if (droppedId) moveTask(droppedId, col.id);
              }}
              className={`flex min-h-[260px] flex-col overflow-hidden rounded-2xl border transition-colors ${
                isDropTarget
                  ? 'border-cyan-400/70 bg-cyan-500/[0.06]'
                  : 'border-slate-700/70 dark-card'
              }`}
            >
              <div className={`flex items-center justify-between border-b border-slate-800/80 px-4 py-3 ${col.headerBg}`}>
                <h2 className={`font-display text-sm font-bold ${col.accent}`}>{col.title}</h2>
                <span className="font-mono text-xs font-semibold text-slate-300 tabular-nums">
                  {colTasks.length}
                </span>
              </div>

              <div className="flex-1 space-y-3 p-3">
                {colTasks.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    {tasks.length === 0 ? 'Click "AI Generate Tasks" or "Sync Checklist"' : 'No tasks here'}
                  </p>
                ) : (
                  colTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    const prevCol = colIdx > 0 ? COLUMN_ORDER[colIdx - 1] : null;
                    const nextCol = colIdx < COLUMN_ORDER.length - 1 ? COLUMN_ORDER[colIdx + 1] : null;

                    return (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDropColumn(null);
                        }}
                        className={`rounded-xl border p-3.5 space-y-2.5 transition-all cursor-grab active:cursor-grabbing ${
                          overdue
                            ? 'border-rose-500/50 bg-rose-500/[0.08]'
                            : task.status === 'completed'
                              ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                              : 'border-slate-700/80 bg-[#080F20] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={task.status === 'completed'}
                            onChange={(e) => onToggleTaskComplete(task.id, e.target.checked)}
                            aria-label={`Mark ${task.title} as completed`}
                            className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 accent-emerald-500 shrink-0 cursor-pointer"
                          />
                          <div className="min-w-0 flex-1">
                            <h3
                              className={`text-sm font-semibold leading-snug ${
                                task.status === 'completed' ? 'text-slate-400 line-through' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </h3>
                            {task.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 font-semibold capitalize ${PRIORITY_STYLE[task.priority]}`}
                          >
                            {task.priority}
                          </span>
                          {task.linkedChecklistId && (
                            <span
                              title="Synced with Deliverables Checklist"
                              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-200"
                            >
                              <Link2 className="h-3 w-3" aria-hidden="true" />
                              Checklist
                            </span>
                          )}
                          {task.needsClientApproval && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-amber-200">
                              Approval
                            </span>
                          )}
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/45 bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-200">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Overdue
                            </span>
                          )}
                        </div>

                        {task.deadline && (
                          <p
                            className={`flex items-center gap-1 text-[11px] font-mono tabular-nums ${
                              overdue ? 'text-rose-300 font-semibold' : 'text-slate-400'
                            }`}
                          >
                            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Due {task.deadline}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                          <div className="flex items-center gap-1">
                            {prevCol && (
                              <button
                                type="button"
                                onClick={() => moveTask(task.id, prevCol)}
                                aria-label={`Move ${task.title} left`}
                                title={`Move to ${COLUMNS[colIdx - 1].title}`}
                                className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                              >
                                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                            {nextCol && (
                              <button
                                type="button"
                                onClick={() => moveTask(task.id, nextCol)}
                                aria-label={`Move ${task.title} right`}
                                title={`Move to ${COLUMNS[colIdx + 1].title}`}
                                className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                              >
                                <ArrowRight className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                            {task.status === 'completed' && (
                              <CheckCircle2 className="ml-1 h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditTask(task)}
                              aria-label={`Edit ${task.title}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTask(task)}
                              aria-label={`Delete ${task.title}`}
                              className="rounded-md p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
