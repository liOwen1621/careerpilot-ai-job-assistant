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
  interviewKitPrompt,
  jobAnalysisPrompt,
  requirementMappingPrompt,
  resumeEvidencePrompt,
  resumeTailoringPrompt,
} from "./prompts.js";

const MatchOutputSchema = z.object({
  matches: z.array(RequirementMatchSchema),
});
const RewriteOutputSchema = z.object({
  rewrites: z.array(ResumeRewriteSchema).min(1),
});
const InterviewOutputSchema = z.object({
  questions: z.array(InterviewQuestionSchema).length(6),
});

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
        schema: JobProfileSchema,
        nodeName: "analyze_job",
        messages: userMessage(jobAnalysisPrompt(jobDescription)),
      });
    },
    async extractResumeEvidence(resumeText) {
      return invokeStructured({
        client,
        schema: CandidateProfileSchema,
        nodeName: "extract_resume_evidence",
        messages: userMessage(resumeEvidencePrompt(resumeText)),
      });
    },
    async mapRequirements(jobProfile, candidateProfile) {
      const output = await invokeStructured({
        client,
        schema: MatchOutputSchema,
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
        schema: RewriteOutputSchema,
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
        schema: InterviewOutputSchema,
        nodeName: "generate_interview_kit",
        messages: userMessage(
          interviewKitPrompt(jobProfile, candidateProfile, matches),
        ),
      });
      return output.questions;
    },
  };
}
