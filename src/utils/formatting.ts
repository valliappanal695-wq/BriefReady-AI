import type {
  BriefAnalysisResult,
  ChecklistItem,
  ClientQuestion,
  ProjectBrief,
  ProjectTask,
  ResolutionRecord,
} from '../types/brief';
import { calculateKanbanMetrics, calculateProjectHealth, isTaskOverdue } from './metrics';

/**
 * Normalizes whitespace and quotes to check whether a model-extracted quote
 * actually matches verbatim text inside the user's original client request.
 */
export function isQuoteVerbatim(quote: string, sourceText: string): boolean {
  const cleanQuote = quote
    .replace(/^[“"'\s]+|[”"'\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!cleanQuote) return false;

  const cleanSource = sourceText.replace(/\s+/g, ' ').trim().toLowerCase();
  return cleanSource.includes(cleanQuote);
}

/**
 * Copies text to clipboard using the modern Clipboard API with a safe
 * textarea fallback for restricted iframe or non-HTTPS preview environments.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback.
    }
  }

  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.setAttribute('readonly', '');
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '-9999px';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const succeeded = document.execCommand('copy');
    document.body.removeChild(textArea);
    return succeeded;
  } catch {
    return false;
  }
}

export function formatBriefAsText(projectTitle: string, brief: ProjectBrief): string {
  const formatList = (items: string[]) =>
    items.length > 0 ? items.map((item) => `- ${item}`).join('\n') : '- To Be Confirmed';

  return [
    `PROJECT BRIEF: ${projectTitle}`,
    '',
    '1. Project Overview',
    brief.overview || 'To Be Confirmed',
    '',
    '2. Project Objectives',
    formatList(brief.objectives),
    '',
    '3. Target Audience',
    brief.targetAudience || 'To Be Confirmed',
    '',
    '4. Confirmed Requirements',
    formatList(brief.confirmedRequirements),
    '',
    '5. Unclear Requirements',
    formatList(brief.unclearRequirements),
    '',
    '6. Missing Information',
    formatList(brief.missingInformation),
    '',
    '7. Scope of Work',
    formatList(brief.scopeOfWork),
    '',
    '8. Expected Deliverables',
    formatList(brief.expectedDeliverables),
    '',
    '9. Constraints and Deadlines',
    formatList(brief.constraintsAndDeadlines),
  ].join('\n');
}

export function formatChecklistAsText(checklist: ChecklistItem[]): string {
  if (checklist.length === 0) return 'DELIVERABLES CHECKLIST\n\nNo items yet.';
  const completedCount = checklist.filter((item) => item.completed).length;
  const pendingCount = checklist.length - completedCount;
  const lines = checklist.map((item) => {
    const check = item.completed ? '[x]' : '[ ]';
    const flag = item.needsClientApproval ? ' (Needs client approval)' : '';
    const note = item.notes ? `\n    Note: ${item.notes}` : '';
    return `${check} ${item.text}${flag}${note}`;
  });
  return [
    'DELIVERABLES CHECKLIST',
    `${completedCount} completed · ${pendingCount} pending · ${checklist.length} total`,
    '',
    ...lines,
  ].join('\n');
}

export function formatQuestionsAsText(questions: ClientQuestion[]): string {
  const sections: Array<{ key: ClientQuestion['priority']; heading: string }> = [
    { key: 'high', heading: 'High Priority' },
    { key: 'medium', heading: 'Medium Priority' },
    { key: 'low', heading: 'Low Priority' },
  ];

  const blocks = ['CLIENT CLARIFICATION QUESTIONS', ''];
  let index = 1;

  for (const section of sections) {
    const items = questions.filter((q) => q.priority === section.key);
    if (items.length === 0) continue;
    blocks.push(section.heading);
    for (const item of items) {
      blocks.push(`${index}. ${item.question}`);
      if (item.reason) {
        blocks.push(`   Why this matters: ${item.reason}`);
      }
      index += 1;
    }
    blocks.push('');
  }

  return blocks.join('\n').trim();
}

export function formatAnalysisAsText(result: BriefAnalysisResult): string {
  const formatCategory = (
    heading: string,
    items: BriefAnalysisResult['confirmed'],
    showQuotes: boolean
  ) => {
    const lines = [heading];
    if (items.length === 0) {
      lines.push('- None identified');
    } else {
      for (const item of items) {
        lines.push(`- ${item.title}: ${item.detail}`);
        if (showQuotes && item.quote) {
          lines.push(`  Original quote: "${item.quote}"`);
        }
      }
    }
    return lines.join('\n');
  };

  return [
    `REQUIREMENTS ANALYSIS: ${result.projectTitle}`,
    result.summaryNote,
    '',
    formatCategory('A. CONFIRMED REQUIREMENTS', result.confirmed, true),
    '',
    formatCategory('B. UNCLEAR REQUIREMENTS', result.unclear, true),
    '',
    formatCategory('C. MISSING INFORMATION', result.missing, false),
  ].join('\n');
}

export function formatResolutionHistoryAsText(
  resolutionRecords: ResolutionRecord[] = []
): string {
  const lines = ['RESOLUTION HISTORY', ''];
  if (resolutionRecords.length === 0) {
    lines.push('No missing-requirement resolutions recorded yet.');
    return lines.join('\n');
  }

  const applied = resolutionRecords.filter((r) => r.state === 'applied');
  const pending = resolutionRecords.filter((r) => r.state === 'pending');

  lines.push(`${applied.length} resolved · ${pending.length} pending client confirmation`);
  lines.push('');

  if (applied.length > 0) {
    lines.push('Applied Resolutions');
    applied.forEach((rec, idx) => {
      const destination = rec.appliedStatus === 'confirmed' ? 'Confirmed' : 'Unclear (needs follow-up)';
      const methodLabel =
        rec.method === 'guided'
          ? 'Guided Questions'
          : rec.method === 'remedy'
            ? 'Client Confirmed Remedy'
            : 'Resolution Assistant';
      const dateStr = rec.resolvedAt ? new Date(rec.resolvedAt).toLocaleString() : 'Unknown date';
      lines.push(`${idx + 1}. ${rec.updatedTitle} [Moved to ${destination}]`);
      lines.push(`   Original missing item: ${rec.originalMissingItem.title}`);
      lines.push(`   Method: ${methodLabel} · Recorded: ${dateStr}`);
      if (rec.updatedDetail) {
        lines.push(`   Decision: ${rec.updatedDetail}`);
      }
      if (rec.userAnswerSummary && rec.userAnswerSummary !== rec.updatedDetail) {
        lines.push(`   Answers / Notes: ${rec.userAnswerSummary}`);
      }
    });
    lines.push('');
  }

  if (pending.length > 0) {
    lines.push('Pending Client Confirmation');
    pending.forEach((rec, idx) => {
      const dateStr = rec.resolvedAt ? new Date(rec.resolvedAt).toLocaleString() : 'Unknown date';
      lines.push(`${idx + 1}. ${rec.originalMissingItem.title} [Awaiting client confirmation]`);
      lines.push(`   Recorded: ${dateStr}`);
      if (rec.updatedDetail) {
        lines.push(`   Note: ${rec.updatedDetail}`);
      }
    });
  }

  return lines.join('\n').trim();
}

export function formatTasksAsText(tasks: ProjectTask[] = []): string {
  const lines = ['TASKS & KANBAN SUMMARY', ''];
  if (tasks.length === 0) {
    lines.push('No Kanban tasks created yet.');
    return lines.join('\n');
  }
  const m = calculateKanbanMetrics(tasks);
  lines.push(
    `${m.completed} completed · ${m.inProgress} in progress · ${m.review} in review · ${m.todo} to do · ${m.overdue} overdue`
  );
  lines.push('');
  tasks.forEach((task) => {
    const overdueTag = isTaskOverdue(task) ? ' [OVERDUE]' : '';
    const due = task.deadline ? ` (Due: ${task.deadline})` : '';
    lines.push(`- [${task.status.toUpperCase()}] [${task.priority.toUpperCase()}] ${task.title}${due}${overdueTag}`);
  });
  return lines.join('\n');
}

export function formatFullReportAsText(
  result: BriefAnalysisResult,
  resolutionRecords: ResolutionRecord[] = [],
  tasks: ProjectTask[] = []
): string {
  const divider = '\n' + '—'.repeat(40) + '\n\n';
  const health = calculateProjectHealth(result, tasks);
  const sections = [
    `BRIEFREADY REPORT — ${result.projectTitle}`,
    `Project Health Score: ${health.score}/100 (${health.status})`,
    result.summaryNote,
    divider + formatAnalysisAsText(result),
    divider + formatBriefAsText(result.projectTitle, result.brief),
    divider + formatChecklistAsText(result.checklist),
    divider + formatQuestionsAsText(result.questions),
    divider + formatResolutionHistoryAsText(resolutionRecords),
  ];
  if (tasks.length > 0) {
    sections.push(divider + formatTasksAsText(tasks));
  }
  sections.push('');
  return sections.join('\n');
}
