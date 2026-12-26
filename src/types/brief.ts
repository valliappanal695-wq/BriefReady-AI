export interface AnalysisItem {
  id: string;
  title: string;
  detail: string;
  quote: string;
  /** Distinguishes original client statements from user-provided resolutions */
  source?: 'client' | 'resolution';
  /** Stores user-provided resolution note separately from original client quote */
  resolutionNote?: string;
}

export interface ProjectBrief {
  overview: string;
  objectives: string[];
  targetAudience: string;
  confirmedRequirements: string[];
  unclearRequirements: string[];
  missingInformation: string[];
  scopeOfWork: string[];
  expectedDeliverables: string[];
  constraintsAndDeadlines: string[];
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  needsClientApproval: boolean;
  sourceQuote: string;
  notes: string;
}

export type QuestionPriority = 'high' | 'medium' | 'low';

export interface ClientQuestion {
  id: string;
  priority: QuestionPriority;
  question: string;
  reason: string;
}

export interface BriefAnalysisResult {
  projectTitle: string;
  summaryNote: string;
  confirmed: AnalysisItem[];
  unclear: AnalysisItem[];
  missing: AnalysisItem[];
  brief: ProjectBrief;
  checklist: ChecklistItem[];
  questions: ClientQuestion[];
}

export interface AnalyzeApiResponse {
  result: BriefAnalysisResult;
  analyzedAt: string;
  characterCount: number;
}

export interface SampleRequest {
  id: string;
  label: string;
  shortDesc: string;
  text: string;
}

/* ---- Missing Information Resolution Types ---- */

export interface GuidedQuestion {
  id: string;
  question: string;
  whyAsking: string;
  options: string[];
}

export interface GuidedAnswer {
  question: string;
  answer: string;
}

export interface RemedyResult {
  whyNeeded: string;
  recommendedSteps: string[];
  practicalExample: string;
  clientMessage: string;
}

export interface ResolutionEvaluation {
  suggestedStatus: 'confirmed' | 'unclear';
  updatedTitle: string;
  updatedDetail: string;
  briefLine: string;
  reasoning: string;
  needsClientConfirmation: boolean;
}

export type ResolutionMethod = 'guided' | 'remedy' | 'assistant';

export interface ResolutionRecord {
  id: string;
  originalMissingItem: AnalysisItem;
  method: ResolutionMethod;
  /** 'pending' keeps it flagged as awaiting client confirmation; 'applied' moved it to confirmed/unclear */
  state: 'pending' | 'applied';
  appliedStatus?: 'confirmed' | 'unclear';
  createdItemId?: string;
  updatedTitle: string;
  updatedDetail: string;
  userAnswerSummary: string;
  resolvedAt: string;
  /** Snapshot of the previous brief missingInformation line removed when applied */
  removedBriefMissingLine?: string;
  addedBriefLine?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: {
    label: string;
    targetView:
      | 'home'
      | 'workspace'
      | 'resolution-center'
      | 'management'
      | 'dashboard'
      | 'suggestions'
      | 'tasks'
      | 'messages'
      | 'review'
      | 'results'
      | 'resolve'
      | 'brief'
      | 'deliverables'
      | 'questions'
      | 'progress'
      | 'challenge'
      | 'quality'
      | 'about';
  };
}

/* ---- 1. AI Smart Suggestions ---- */

export interface SuggestionOption {
  label: string;
  detail: string;
  briefLine: string;
}

export type SuggestionStatus = 'pending' | 'accepted' | 'rejected';

export interface SmartSuggestion {
  id: string;
  targetId: string;
  targetCategory: 'missing' | 'unclear' | 'general';
  targetTitle: string;
  title: string;
  rationale: string;
  options: SuggestionOption[];
  selectedOptionIndex: number;
  editedTitle: string;
  editedDetail: string;
  editedBriefLine: string;
  status: SuggestionStatus;
  createdAt: string;
  decidedAt?: string;
}

/* ---- 2. AI Project Health Score ---- */

export type ProjectHealthStatus = 'Healthy' | 'At Risk' | 'Needs Attention';

export interface HealthReason {
  label: string;
  impact: string;
  positive: boolean;
}

export interface ProjectHealthReport {
  score: number;
  status: ProjectHealthStatus;
  tone: 'emerald' | 'amber' | 'rose';
  reasons: HealthReason[];
  recommendations: string[];
  breakdown: {
    clarityScore: number;
    missingPenalty: number;
    approvalPenalty: number;
    taskProgressScore: number;
    overduePenalty: number;
  };
}

/* ---- 3. AI Auto Task Generation & Kanban Board ---- */

export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';

export interface ProjectTask {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  deadline: string; // YYYY-MM-DD or ''
  status: TaskStatus;
  source: 'ai' | 'manual' | 'checklist';
  sourceRequirementTitle?: string;
  linkedChecklistId?: string;
  needsClientApproval?: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ---- 4. Smart Client Message Generator ---- */

export type ClientMessageType =
  | 'missing_info'
  | 'approval'
  | 'clarify_unclear'
  | 'progress_update';

export type ClientMessageTone = 'friendly' | 'professional' | 'formal';

export interface GeneratedMessageRecord {
  id: string;
  type: ClientMessageType;
  tone: ClientMessageTone;
  subject: string;
  body: string;
  createdAt: string;
}

/* ---- 5. Project Activity History ---- */

export type ActivityType =
  | 'analysis'
  | 'suggestion'
  | 'task'
  | 'checklist'
  | 'message'
  | 'brief'
  | 'resolution'
  | 'health';

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  message: string;
  timestamp: string;
}
