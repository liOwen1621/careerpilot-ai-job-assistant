import { z } from "zod";

import {
  CandidateProfileSchema,
  InterviewQuestionSchema,
  JobProfileSchema,
  RequirementMatchSchema,
  ResumeRewriteSchema,
  type CandidateProfile,
  type InterviewQuestion,
  type JobProfile,
  type RequirementMatch,
  type ResumeRewrite,
} from "../domain/schemas.js";
import {
  invokeStructured,
  type ChatMessage,
  type JsonCompletionClient,
} from "../llm/structured-output.js";
import {
  followupPrompt,
  interviewKitPrompt,
  jobAnalysisPrompt,
  requirementMappingPrompt,
  resumeEvidencePrompt,
  resumeTailoringPrompt,
} from "./prompts.js";
import type { ScoreBreakdown } from "../domain/score.js";
import type { FollowupTurn } from "./state.js";

const BaseMatchOutputSchema = z.object({
  matches: z.array(RequirementMatchSchema),
});
const BaseRewriteOutputSchema = z.object({
  rewrites: z.array(ResumeRewriteSchema).min(1),
});
const BaseInterviewOutputSchema = z.object({
  questions: z.array(InterviewQuestionSchema).length(6),
});
const FollowupOutputSchema = z.object({ answer: z.string().min(1) });

export type FollowupReportContext = {
  jobProfile: JobProfile;
  candidateProfile: CandidateProfile;
  requirementMatches: RequirementMatch[];
  scoreBreakdown: ScoreBreakdown;
  resumeRewrites: ResumeRewrite[];
  interviewQuestions: InterviewQuestion[];
  reportSummary: string;
};

function addDuplicateIssues(
  ids: string[],
  pathPrefix: string,
  context: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  ids.forEach((id, index) => {
    if (seen.has(id)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [pathPrefix, index, "id"],
        message: `Duplicate id: ${id}`,
      });
    }
    seen.add(id);
  });
}

const UniqueJobProfileSchema = JobProfileSchema.superRefine((profile, context) =>
  addDuplicateIssues(
    profile.requirements.map((requirement) => requirement.id),
    "requirements",
    context,
  ),
);

function candidateProfileSchema(resumeText: string) {
  return CandidateProfileSchema.superRefine((profile, context) => {
    addDuplicateIssues(
      profile.evidence.map((evidence) => evidence.id),
      "evidence",
      context,
    );
    profile.evidence.forEach((evidence, index) => {
      if (!resumeText.includes(evidence.sourceQuote)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["evidence", index, "sourceQuote"],
          message: "sourceQuote must occur verbatim in the resume",
        });
      }
    });
  });
}

function matchOutputSchema(
  jobProfile: JobProfile,
  candidateProfile: CandidateProfile,
) {
  const requirementIds = new Set(
    jobProfile.requirements.map((requirement) => requirement.id),
  );
  const evidenceIds = new Set(
    candidateProfile.evidence.map((evidence) => evidence.id),
  );
  return BaseMatchOutputSchema.superRefine((output, context) => {
    const matchIds = output.matches.map((match) => match.requirementId);
    addDuplicateIssues(matchIds, "matches", context);
    output.matches.forEach((match, index) => {
      if (!requirementIds.has(match.requirementId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["matches", index, "requirementId"],
          message: `Unknown requirement id: ${match.requirementId}`,
        });
      }
      match.evidenceIds.forEach((evidenceId) => {
        if (!evidenceIds.has(evidenceId)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["matches", index, "evidenceIds"],
            message: `Unknown evidence id: ${evidenceId}`,
          });
        }
      });
    });
    requirementIds.forEach((requirementId) => {
      if (!matchIds.includes(requirementId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["matches"],
          message: `Missing requirement match: ${requirementId}`,
        });
      }
    });
  });
}

function rewriteOutputSchema(resumeText: string) {
  return BaseRewriteOutputSchema.superRefine((output, context) => {
    output.rewrites.forEach((rewrite, index) => {
      if (!resumeText.includes(rewrite.original)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["rewrites", index, "original"],
          message: "original must occur verbatim in the resume",
        });
      }
    });
  });
}

function interviewOutputSchema(candidateProfile: CandidateProfile) {
  const evidenceIds = new Set(
    candidateProfile.evidence.map((evidence) => evidence.id),
  );
  return BaseInterviewOutputSchema.superRefine((output, context) => {
    output.questions.forEach((question, index) => {
      question.evidenceIds.forEach((evidenceId) => {
        if (!evidenceIds.has(evidenceId)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["questions", index, "evidenceIds"],
            message: `Unknown evidence id: ${evidenceId}`,
          });
        }
      });
    });
  });
}

export type CareerAnalysisServices = {
  analyzeJob(jobDescription: string): Promise<JobProfile>;
  extractResumeEvidence(resumeText: string): Promise<CandidateProfile>;
  mapRequirements(
    jobProfile: JobProfile,
    candidateProfile: CandidateProfile,
  ): Promise<RequirementMatch[]>;
  tailorResume(
    resumeText: string,
    jobProfile: JobProfile,
    matches: RequirementMatch[],
  ): Promise<ResumeRewrite[]>;
  generateInterviewKit(
    jobProfile: JobProfile,
    candidateProfile: CandidateProfile,
    matches: RequirementMatch[],
  ): Promise<InterviewQuestion[]>;
  answerFollowup(
    context: FollowupReportContext,
    question: string,
    history: FollowupTurn[],
  ): Promise<string>;
};

function userMessage(content: string): ChatMessage[] {
  return [{ role: "user", content }];
}

export function createDeepSeekCareerServices(
  client: JsonCompletionClient,
): CareerAnalysisServices {
  return {
    async analyzeJob(jobDescription) {
      return invokeStructured({
        client,
        schema: UniqueJobProfileSchema,
        nodeName: "analyze_job",
        messages: userMessage(jobAnalysisPrompt(jobDescription)),
      });
    },
    async extractResumeEvidence(resumeText) {
      return invokeStructured({
        client,
        schema: candidateProfileSchema(resumeText),
        nodeName: "extract_resume_evidence",
        messages: userMessage(resumeEvidencePrompt(resumeText)),
      });
    },
    async mapRequirements(jobProfile, candidateProfile) {
      const output = await invokeStructured({
        client,
        schema: matchOutputSchema(jobProfile, candidateProfile),
        nodeName: "map_requirements",
        messages: userMessage(
          requirementMappingPrompt(jobProfile, candidateProfile),
        ),
      });
      return output.matches;
    },
    async tailorResume(resumeText, jobProfile, matches) {
      const output = await invokeStructured({
        client,
        schema: rewriteOutputSchema(resumeText),
        nodeName: "tailor_resume",
        messages: userMessage(
          resumeTailoringPrompt(resumeText, jobProfile, matches),
        ),
      });
      return output.rewrites;
    },
    async generateInterviewKit(jobProfile, candidateProfile, matches) {
      const output = await invokeStructured({
        client,
        schema: interviewOutputSchema(candidateProfile),
        nodeName: "generate_interview_kit",
        messages: userMessage(
          interviewKitPrompt(jobProfile, candidateProfile, matches),
        ),
      });
      return output.questions;
    },
    async answerFollowup(context, question, history) {
      const output = await invokeStructured({
        client,
        schema: FollowupOutputSchema,
        nodeName: "followup_assistant",
        messages: userMessage(followupPrompt(context, question, history)),
      });
      return output.answer;
    },
  };
}
