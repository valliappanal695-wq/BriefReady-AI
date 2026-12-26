import type {
  BriefAnalysisResult,
  ChecklistItem,
  HealthReason,
  ProjectHealthReport,
  ProjectHealthStatus,
  ProjectTask,
} from '../types/brief';

export interface RequirementMetrics {
  total: number;
  confirmed: number;
  unclear: number;
  missing: number;
  confirmedPct: number;
  unclearPct: number;
  missingPct: number;
  completenessLabel: string;
  completenessSummary: string;
  completenessTone: 'emerald' | 'amber' | 'rose' | 'slate';
}

export interface TaskProgressMetrics {
  total: number;
  completed: number;
  pending: number;
  confirmedTasks: number;
  approvalPending: number;
  completionPct: number;
}

/**
 * Calculates requirement completeness strictly from actual AI-returned items
 * without duplicating counts or inventing values.
 */
export function calculateRequirementMetrics(result: BriefAnalysisResult): RequirementMetrics {
  const confirmed = result.confirmed.length;
  const unclear = result.unclear.length;
  const missing = result.missing.length;
  const total = confirmed + unclear + missing;

  if (total === 0) {
    return {
      total: 0,
      confirmed: 0,
      unclear: 0,
      missing: 0,
      confirmedPct: 0,
      unclearPct: 0,
      missingPct: 0,
      completenessLabel: 'No items identified',
      completenessSummary: 'Add requirements manually or re-run analysis with more context.',
      completenessTone: 'slate',
    };
  }

  const confirmedPct = Math.round((confirmed / total) * 100);
  const unclearPct = Math.round((unclear / total) * 100);
  // Keep percentages summing to 100% cleanly when rounding.
  const missingPct = Math.max(0, 100 - confirmedPct - unclearPct);

  let completenessLabel = 'Needs Clarification';
  let completenessSummary = 'Several unclear or missing points should be confirmed before quoting.';
  let completenessTone: RequirementMetrics['completenessTone'] = 'amber';

  if (confirmedPct >= 65 && missing <= 2) {
    completenessLabel = 'Mostly Complete';
    completenessSummary = 'Most key requirements are clearly stated; confirm remaining minor gaps.';
    completenessTone = 'emerald';
  } else if (confirmedPct < 35 || missing >= Math.max(confirmed + 2, 4)) {
    completenessLabel = 'Incomplete Request';
    completenessSummary = 'Major decisions are still missing. Ask High Priority questions first.';
    completenessTone = 'rose';
  }

  return {
    total,
    confirmed,
    unclear,
    missing,
    confirmedPct,
    unclearPct,
    missingPct,
    completenessLabel,
    completenessSummary,
    completenessTone,
  };
}

/**
 * Calculates deliverable task completion separately from requirement completeness.
 */
export function calculateTaskMetrics(checklist: ChecklistItem[]): TaskProgressMetrics {
  const total = checklist.length;
  const completed = checklist.filter((item) => item.completed).length;
  const pending = total - completed;
  const approvalPending = checklist.filter((item) => item.needsClientApproval).length;
  const confirmedTasks = total - approvalPending;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    pending,
    confirmedTasks,
    approvalPending,
    completionPct,
  };
}

/** Returns local calendar date in YYYY-MM-DD format for accurate deadline comparison. */
export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTaskOverdue(task: ProjectTask, todayIso = getTodayLocalIso()): boolean {
  if (task.status === 'completed') return false;
  if (!task.deadline || !/^\d{4}-\d{2}-\d{2}$/.test(task.deadline)) return false;
  return task.deadline < todayIso;
}

export interface KanbanMetrics {
  total: number;
  todo: number;
  inProgress: number;
  review: number;
  completed: number;
  pending: number;
  overdue: number;
  highOrCriticalOpen: number;
  completionPct: number;
}

export function calculateKanbanMetrics(tasks: ProjectTask[]): KanbanMetrics {
  const today = getTodayLocalIso();
  const todo = tasks.filter((t) => t.status === 'todo').length;
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
  const review = tasks.filter((t) => t.status === 'review').length;
  const completed = tasks.filter((t) => t.status === 'completed').length;
  const total = tasks.length;
  const pending = total - completed;
  const overdue = tasks.filter((t) => isTaskOverdue(t, today)).length;
  const highOrCriticalOpen = tasks.filter(
    (t) => t.status !== 'completed' && (t.priority === 'critical' || t.priority === 'high')
  ).length;
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    todo,
    inProgress,
    review,
    completed,
    pending,
    overdue,
    highOrCriticalOpen,
    completionPct,
  };
}

/**
 * Computes a transparent, real-time Project Health Score (0-100) from:
 * - Requirement clarity (confirmed vs total)
 * - Missing requirements count
 * - Pending client approvals (checklist + tasks)
 * - Deliverable & task completion rate
 * - Overdue tasks
 */
export function calculateProjectHealth(
  result: BriefAnalysisResult,
  tasks: ProjectTask[] = []
): ProjectHealthReport {
  const req = calculateRequirementMetrics(result);
  const checklist = calculateTaskMetrics(result.checklist);
  const kanban = calculateKanbanMetrics(tasks);

  // Deduplicated pending approvals (checklist items + unlinked tasks needing approval)
  const linkedChecklistIds = new Set(
    tasks.map((t) => t.linkedChecklistId).filter((id): id is string => Boolean(id))
  );
  const extraTaskApprovals = tasks.filter(
    (t) =>
      t.needsClientApproval &&
      t.status !== 'completed' &&
      (!t.linkedChecklistId || !linkedChecklistIds.has(t.linkedChecklistId))
  ).length;
  const pendingApprovals = checklist.approvalPending + extraTaskApprovals;

  // Base 50 points for clarity (confirmed + partial credit for unclear addressed items)
  const clarityRatio =
    req.total > 0 ? (req.confirmed + req.unclear * 0.25) / req.total : 0.4;
  const clarityScore = Math.round(clarityRatio * 55);

  // Base 25 points for execution progress (combine checklist and Kanban when tasks exist)
  const effectiveCompletionRatio =
    kanban.total > 0 && checklist.total > 0
      ? (checklist.completionPct * 0.5 + kanban.completionPct * 0.5) / 100
      : kanban.total > 0
        ? kanban.completionPct / 100
        : checklist.total > 0
          ? checklist.completionPct / 100
          : 0.4; // neutral starting point before execution starts
  const taskProgressScore = Math.round(effectiveCompletionRatio * 25 + 20 * 1);

  // Penalties
  const missingPenalty = Math.min(30, req.missing * 5);
  const approvalPenalty = Math.min(15, pendingApprovals * 3);
  const overduePenalty = Math.min(25, kanban.overdue * 8);

  const rawScore =
    clarityScore + taskProgressScore - missingPenalty - approvalPenalty - overduePenalty;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let status: ProjectHealthStatus = 'Healthy';
  let tone: ProjectHealthReport['tone'] = 'emerald';
  if (score < 45) {
    status = 'Needs Attention';
    tone = 'rose';
  } else if (score < 75) {
    status = 'At Risk';
    tone = 'amber';
  }

  const reasons: HealthReason[] = [];
  const recommendations: string[] = [];

  if (req.confirmedPct >= 65) {
    reasons.push({
      label: `Strong requirement clarity (${req.confirmedPct}% confirmed)`,
      impact: `+${clarityScore}`,
      positive: true,
    });
  } else {
    reasons.push({
      label: `Low requirement clarity (${req.confirmedPct}% confirmed, ${req.unclear} unclear)`,
      impact: `${clarityScore}/55`,
      positive: false,
    });
    recommendations.push(
      'Clarify unclear items using Smart Suggestions or the Resolution Center to raise clarity.'
    );
  }

  if (req.missing > 0) {
    reasons.push({
      label: `${req.missing} missing ${req.missing === 1 ? 'requirement remains' : 'requirements remain'} open`,
      impact: `-${missingPenalty}`,
      positive: false,
    });
    recommendations.push(
      `Resolve the ${req.missing} open missing ${req.missing === 1 ? 'detail' : 'details'} before committing to final deadlines or quotes.`
    );
  } else if (req.total > 0) {
    reasons.push({
      label: 'All identified requirements are accounted for',
      impact: '0 penalty',
      positive: true,
    });
  }

  if (pendingApprovals > 0) {
    reasons.push({
      label: `${pendingApprovals} deliverable ${pendingApprovals === 1 ? 'item awaits' : 'items await'} client approval`,
      impact: `-${approvalPenalty}`,
      positive: false,
    });
    recommendations.push(
      'Use the Smart Client Message Generator to request formal approval on flagged deliverables.'
    );
  }

  if (kanban.overdue > 0) {
    reasons.push({
      label: `${kanban.overdue} ${kanban.overdue === 1 ? 'task is' : 'tasks are'} overdue`,
      impact: `-${overduePenalty}`,
      positive: false,
    });
    recommendations.push(
      'Review overdue tasks on the Kanban board—update deadlines or mark completed items done.'
    );
  } else if (kanban.total > 0) {
    reasons.push({
      label: 'No overdue tasks on your Kanban board',
      impact: 'On track',
      positive: true,
    });
  }

  if (checklist.total > 0 || kanban.total > 0) {
    const pctLabel =
      kanban.total > 0
        ? `${kanban.completed}/${kanban.total} tasks · ${checklist.completed}/${checklist.total} deliverables`
        : `${checklist.completed}/${checklist.total} deliverables done`;
    reasons.push({
      label: `Execution progress (${pctLabel})`,
      impact: `${Math.round(effectiveCompletionRatio * 100)}%`,
      positive: effectiveCompletionRatio >= 0.5,
    });
  } else {
    recommendations.push(
      'Generate actionable tasks from your confirmed requirements to start tracking execution progress.'
    );
  }

  if (recommendations.length === 0) {
    recommendations.push(
      'Keep momentum steady by reviewing deliverables and sending a concise progress update to your client.'
    );
  }

  return {
    score,
    status,
    tone,
    reasons,
    recommendations,
    breakdown: {
      clarityScore,
      missingPenalty,
      approvalPenalty,
      taskProgressScore,
      overduePenalty,
    },
  };
}

/** Normalizes titles for reliable duplicate prevention across tasks and checklist items. */
export function normalizeKeyText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
