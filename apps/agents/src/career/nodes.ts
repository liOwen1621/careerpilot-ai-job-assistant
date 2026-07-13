import { calculateMatchScore } from "../domain/score.js";
import { normalizeCareerInput } from "../domain/validation.js";
import type { CareerAnalysisServices } from "./services.js";
import type { CareerStateType, CareerStateUpdate } from "./state.js";

function requireValue<T>(value: T | undefined, name: string): T {
  if (value === undefined) {
    throw new Error(`Missing graph state: ${name}`);
  }
  return value;
}

export function createCareerNodes(services: CareerAnalysisServices) {
  return {
    validateInput(state: CareerStateType): CareerStateUpdate {
      const normalized = normalizeCareerInput({
        resumeText: state.resumeText,
        jobDescription: state.jobDescription,
      });
      return {
        ...normalized,
        reportStatus: "running",
        completedNodes: ["validate_input"],
      };
    },
    async analyzeJob(state: CareerStateType): Promise<CareerStateUpdate> {
      return {
        jobProfile: await services.analyzeJob(state.jobDescription),
        completedNodes: ["analyze_job"],
      };
    },
    async extractResumeEvidence(
      state: CareerStateType,
    ): Promise<CareerStateUpdate> {
      return {
        candidateProfile: await services.extractResumeEvidence(state.resumeText),
        completedNodes: ["extract_resume_evidence"],
      };
    },
    async mapRequirements(state: CareerStateType): Promise<CareerStateUpdate> {
      const jobProfile = requireValue(state.jobProfile, "jobProfile");
      const candidateProfile = requireValue(
        state.candidateProfile,
        "candidateProfile",
      );
      return {
        requirementMatches: await services.mapRequirements(
          jobProfile,
          candidateProfile,
        ),
        completedNodes: ["map_requirements"],
      };
    },
    calculateScore(state: CareerStateType): CareerStateUpdate {
      const jobProfile = requireValue(state.jobProfile, "jobProfile");
      const requirementMatches = requireValue(
        state.requirementMatches,
        "requirementMatches",
      );
      return {
        scoreBreakdown: calculateMatchScore(
          jobProfile.requirements,
          requirementMatches,
        ),
        completedNodes: ["calculate_match_score"],
      };
    },
    async tailorResume(state: CareerStateType): Promise<CareerStateUpdate> {
      return {
        resumeRewrites: await services.tailorResume(
          state.resumeText,
          requireValue(state.jobProfile, "jobProfile"),
          requireValue(state.requirementMatches, "requirementMatches"),
        ),
        completedNodes: ["tailor_resume"],
      };
    },
    async generateInterviewKit(
      state: CareerStateType,
    ): Promise<CareerStateUpdate> {
      return {
        interviewQuestions: await services.generateInterviewKit(
          requireValue(state.jobProfile, "jobProfile"),
          requireValue(state.candidateProfile, "candidateProfile"),
          requireValue(state.requirementMatches, "requirementMatches"),
        ),
        completedNodes: ["generate_interview_kit"],
      };
    },
    finalizeReport(state: CareerStateType): CareerStateUpdate {
      const jobProfile = requireValue(state.jobProfile, "jobProfile");
      const score = requireValue(state.scoreBreakdown, "scoreBreakdown");
      requireValue(state.resumeRewrites, "resumeRewrites");
      requireValue(state.interviewQuestions, "interviewQuestions");
      return {
        reportSummary: `${jobProfile.title} 综合匹配度 ${score.total} 分，报告已生成。`,
        reportStatus: "complete",
        completedNodes: ["finalize_report"],
      };
    },
  };
}
