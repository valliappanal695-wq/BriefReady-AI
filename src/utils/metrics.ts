import type { BriefAnalysisResult, ChecklistItem } from '../types/brief';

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
