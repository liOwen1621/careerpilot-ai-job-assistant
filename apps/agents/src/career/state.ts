import { Annotation } from "@langchain/langgraph";

import type {
  CandidateProfile,
  InterviewQuestion,
  JobProfile,
  RequirementMatch,
  ResumeRewrite,
} from "../domain/schemas.js";
import type { ScoreBreakdown } from "../domain/score.js";

export type ReportStatus = "idle" | "running" | "complete" | "failed";
export type FollowupTurn = { question: string; answer: string };

export const CareerState = Annotation.Root({
  resumeText: Annotation<string>,
  jobDescription: Annotation<string>,
  jobProfile: Annotation<JobProfile | undefined>,
  candidateProfile: Annotation<CandidateProfile | undefined>,
  requirementMatches: Annotation<RequirementMatch[] | undefined>,
  scoreBreakdown: Annotation<ScoreBreakdown | undefined>,
  resumeRewrites: Annotation<ResumeRewrite[] | undefined>,
  interviewQuestions: Annotation<InterviewQuestion[] | undefined>,
  reportSummary: Annotation<string | undefined>,
  followupQuestion: Annotation<string | undefined, string | null | undefined>({
    reducer: (_, update) => (update === null ? undefined : update),
  }),
  followupAnswer: Annotation<string | undefined, string | null | undefined>({
    reducer: (_, update) => (update === null ? undefined : update),
  }),
  followupHistory: Annotation<FollowupTurn[], FollowupTurn[] | null>({
    reducer: (current, update) =>
      update === null ? [] : [...current, ...update],
    default: () => [],
  }),
  reportStatus: Annotation<ReportStatus>({
    reducer: (_, update) => update,
    default: () => "idle",
  }),
  completedNodes: Annotation<string[], string[] | null>({
    reducer: (current, update) =>
      update === null ? [] : [...current, ...update],
    default: () => [],
  }),
  nodeErrors: Annotation<Record<string, string>, Record<string, string> | null>({
    reducer: (current, update) =>
      update === null ? {} : { ...current, ...update },
    default: () => ({}),
  }),
});

export type CareerStateType = typeof CareerState.State;
export type CareerStateUpdate = typeof CareerState.Update;
