import { z } from "zod";

export const RequirementCategorySchema = z.enum([
  "skill",
  "experience",
  "education",
  "responsibility",
  "other",
]);

export const JobRequirementSchema = z.object({
  id: z.string().min(1),
  category: RequirementCategorySchema,
  description: z.string().min(1),
  weight: z.number().positive().max(100),
  mustHave: z.boolean(),
});

export const JobProfileSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  requirements: z.array(JobRequirementSchema).min(1),
});

export const ResumeEvidenceSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  sourceQuote: z.string().min(1),
  skills: z.array(z.string().min(1)),
});

export const CandidateProfileSchema = z.object({
  summary: z.string().min(1),
  evidence: z.array(ResumeEvidenceSchema),
});

export const MatchLevelSchema = z.enum([
  "strong",
  "partial",
  "weak",
  "missing",
]);

export const RequirementMatchSchema = z
  .object({
    requirementId: z.string().min(1),
    level: MatchLevelSchema,
    evidenceIds: z.array(z.string().min(1)),
    explanation: z.string().min(1),
    confidence: z.number().min(0).max(1),
  })
  .superRefine((match, context) => {
    if (match.level === "strong" && match.evidenceIds.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["evidenceIds"],
        message: "Strong matches require at least one resume evidence item.",
      });
    }
  });

export const ResumeRewriteSchema = z.object({
  section: z.string().min(1),
  original: z.string().min(1),
  rewritten: z.string().min(1),
  reason: z.string().min(1),
});

export const InterviewQuestionSchema = z.object({
  question: z.string().min(1),
  focus: z.string().min(1),
  answerFramework: z.array(z.string().min(1)).min(1),
  evidenceIds: z.array(z.string().min(1)),
});

export type JobRequirement = z.infer<typeof JobRequirementSchema>;
export type JobProfile = z.infer<typeof JobProfileSchema>;
export type ResumeEvidence = z.infer<typeof ResumeEvidenceSchema>;
export type CandidateProfile = z.infer<typeof CandidateProfileSchema>;
export type MatchLevel = z.infer<typeof MatchLevelSchema>;
export type RequirementMatch = z.infer<typeof RequirementMatchSchema>;
export type ResumeRewrite = z.infer<typeof ResumeRewriteSchema>;
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;
