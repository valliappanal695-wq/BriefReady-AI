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
