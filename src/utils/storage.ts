import type {
  ActivityEntry,
  BriefAnalysisResult,
  ChatMessage,
  GeneratedMessageRecord,
  ProjectTask,
  ResolutionRecord,
  SmartSuggestion,
} from '../types/brief';

export const STORAGE_KEY = 'briefready_workspace_v1';
export const STORAGE_SCHEMA_VERSION = 1;
export const MAX_SAVED_PROJECTS = 50;

export type StoredSourceType = 'client_message' | 'project_notes';

export interface StoredProjectRecord {
  id: string;
  analyzedAt: string;
  updatedAt: string;
  sourceType: StoredSourceType;
  sourceText: string;
  result: BriefAnalysisResult;
  resolutionRecords: ResolutionRecord[];
  suggestions?: SmartSuggestion[];
  tasks?: ProjectTask[];
  messageHistory?: GeneratedMessageRecord[];
  activityLog?: ActivityEntry[];
  aiHealthTips?: string[];
}

export interface StoredDraftState {
  draftId: string;
  sourceType: StoredSourceType;
  projectText: string;
}

export interface StoredWorkspaceState {
  version: number;
  activeReviewId: string | null;
  draft: StoredDraftState;
  projects: StoredProjectRecord[];
  chatByProjectId: Record<string, ChatMessage[]>;
}

/** Generates a collision-resistant ID for projects, drafts, and records. */
export function createUniqueId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function isValidProjectRecord(value: unknown): value is StoredProjectRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<StoredProjectRecord>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    typeof r.analyzedAt === 'string' &&
    (r.sourceType === 'client_message' || r.sourceType === 'project_notes') &&
    typeof r.sourceText === 'string' &&
    Boolean(r.result && typeof r.result === 'object') &&
    Array.isArray(r.result?.confirmed) &&
    Array.isArray(r.result?.unclear) &&
    Array.isArray(r.result?.missing) &&
    Array.isArray(r.result?.checklist) &&
    Array.isArray(r.result?.questions) &&
    Boolean(r.result?.brief && typeof r.result.brief === 'object') &&
    Array.isArray(r.resolutionRecords)
  );
}

function isValidChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== 'object') return false;
  const m = value as Partial<ChatMessage>;
  return (
    typeof m.id === 'string' &&
    (m.role === 'user' || m.role === 'assistant') &&
    typeof m.content === 'string'
  );
}

export function loadWorkspaceState(): StoredWorkspaceState | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWorkspaceState> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    const projects = Array.isArray(parsed.projects)
      ? parsed.projects.filter(isValidProjectRecord).map((p) => ({
          ...p,
          updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : p.analyzedAt,
          suggestions: Array.isArray(p.suggestions) ? p.suggestions : [],
          tasks: Array.isArray(p.tasks) ? p.tasks : [],
          messageHistory: Array.isArray(p.messageHistory) ? p.messageHistory : [],
          activityLog: Array.isArray(p.activityLog) ? p.activityLog : [],
          aiHealthTips: Array.isArray(p.aiHealthTips)
            ? p.aiHealthTips.filter((t): t is string => typeof t === 'string')
            : [],
        }))
      : [];

    const draftSource: StoredSourceType =
      parsed.draft?.sourceType === 'project_notes' ? 'project_notes' : 'client_message';
    const draft: StoredDraftState = {
      draftId:
        typeof parsed.draft?.draftId === 'string' && parsed.draft.draftId.trim()
          ? parsed.draft.draftId
          : createUniqueId('draft'),
      sourceType: draftSource,
      projectText: typeof parsed.draft?.projectText === 'string' ? parsed.draft.projectText : '',
    };

    const rawChats = parsed.chatByProjectId;
    const chatByProjectId: Record<string, ChatMessage[]> = {};
    if (rawChats && typeof rawChats === 'object') {
      for (const [key, list] of Object.entries(rawChats)) {
        if (typeof key === 'string' && Array.isArray(list)) {
          chatByProjectId[key] = list.filter(isValidChatMessage);
        }
      }
    }

    const activeReviewId =
      typeof parsed.activeReviewId === 'string' &&
      projects.some((p) => p.id === parsed.activeReviewId)
        ? parsed.activeReviewId
        : null;

    return {
      version: STORAGE_SCHEMA_VERSION,
      activeReviewId,
      draft,
      projects,
      chatByProjectId,
    };
  } catch {
    return null;
  }
}

export function saveWorkspaceState(
  state: StoredWorkspaceState
): { ok: true } | { ok: false; error: string } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, error: 'Browser storage is unavailable in this environment.' };
  }
  try {
    const payload: StoredWorkspaceState = {
      ...state,
      version: STORAGE_SCHEMA_VERSION,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22);
    return {
      ok: false,
      error: isQuota
        ? 'Browser storage is full. Please export or remove older saved projects to keep saving changes.'
        : 'Could not save changes to browser storage.',
    };
  }
}

export function buildReportFilename(projectTitle: string): string {
  const slug = projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const dateStamp = new Date().toISOString().slice(0, 10);
  return `briefready-${slug || 'project'}-report-${dateStamp}.txt`;
}

export function downloadTextFile(filename: string, content: string): boolean {
  try {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
