export type MatchLevel = "strong" | "partial" | "weak" | "missing";
export type ReportStatus = "idle" | "running" | "complete" | "failed";

export type CareerInput = {
  resumeText: string;
  jobDescription: string;
};

export type JobRequirement = {
  id: string;
  category: "skill" | "experience" | "education" | "responsibility" | "other";
  description: string;
  weight: number;
  mustHave: boolean;
};

export type JobProfile = {
  title: string;
  summary: string;
  requirements: JobRequirement[];
};

export type ResumeEvidence = {
  id: string;
  statement: string;
  sourceQuote: string;
  skills: string[];
};

export type CandidateProfile = {
  summary: string;
  evidence: ResumeEvidence[];
};

export type RequirementMatch = {
  requirementId: string;
  level: MatchLevel;
  evidenceIds: string[];
  explanation: string;
  confidence: number;
};

export type ScoreItem = {
  requirementId: string;
  level: MatchLevel;
  normalizedWeight: number;
  coefficient: number;
  points: number;
  evidenceIds: string[];
  explanation: string;
};

export type ScoreBreakdown = { total: number; items: ScoreItem[] };

export type ResumeRewrite = {
  section: string;
  original: string;
  rewritten: string;
  reason: string;
};

export type InterviewQuestion = {
  question: string;
  focus: string;
  answerFramework: string[];
  evidenceIds: string[];
};

export type CareerState = CareerInput & {
  jobProfile?: JobProfile;
  candidateProfile?: CandidateProfile;
  requirementMatches?: RequirementMatch[];
  scoreBreakdown?: ScoreBreakdown;
  resumeRewrites?: ResumeRewrite[];
  interviewQuestions?: InterviewQuestion[];
  reportSummary?: string;
  followupQuestion?: string;
  followupAnswer?: string;
  followupHistory: { question: string; answer: string }[];
  reportStatus: ReportStatus;
  completedNodes: string[];
  nodeErrors: Record<string, string>;
};
