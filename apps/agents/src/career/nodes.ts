import { calculateMatchScore } from "../domain/score.js";
import { ScoreInputError } from "../domain/score.js";
import {
  CareerInputError,
  normalizeCareerInput,
} from "../domain/validation.js";
import {
  DeepSeekConfigurationError,
  DeepSeekRequestError,
} from "../llm/deepseek.js";
import { StructuredOutputError } from "../llm/structured-output.js";
import type { CareerAnalysisServices } from "./services.js";
import type { CareerStateType, CareerStateUpdate } from "./state.js";

function requireValue<T>(value: T | undefined, name: string): T {
  if (value === undefined) {
    throw new Error(`Missing graph state: ${name}`);
  }
  return value;
}

function displayError(error: unknown): string {
  if (
    error instanceof CareerInputError ||
    error instanceof ScoreInputError ||
    error instanceof DeepSeekConfigurationError ||
    error instanceof DeepSeekRequestError ||
    error instanceof StructuredOutputError
  ) {
    return error.message;
  }
  return "该步骤执行失败，请稍后重试。";
}

async function captureFailure(
  nodeName: string,
  operation: () => CareerStateUpdate | Promise<CareerStateUpdate>,
): Promise<CareerStateUpdate> {
  try {
    return await operation();
  } catch (error) {
    return { nodeErrors: { [nodeName]: displayError(error) } };
  }
}

export function createCareerNodes(services: CareerAnalysisServices) {
  return {
    resetRun(): CareerStateUpdate {
      return {
        completedNodes: null,
        nodeErrors: null,
        reportStatus: "idle",
        followupQuestion: null,
        followupAnswer: null,
        followupHistory: null,
      };
    },
    resetFollowup(): CareerStateUpdate {
      return { nodeErrors: null, followupAnswer: null };
    },
    validateInput(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("validate_input", () => {
        const normalized = normalizeCareerInput({
          resumeText: state.resumeText,
          jobDescription: state.jobDescription,
        });
        return {
          ...normalized,
          reportStatus: "running",
          completedNodes: ["validate_input"],
        };
      });
    },
    async analyzeJob(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("analyze_job", async () => ({
          jobProfile: await services.analyzeJob(state.jobDescription),
          completedNodes: ["analyze_job"],
        }));
    },
    async extractResumeEvidence(
      state: CareerStateType,
    ): Promise<CareerStateUpdate> {
      return captureFailure("extract_resume_evidence", async () => ({
        candidateProfile: await services.extractResumeEvidence(state.resumeText),
        completedNodes: ["extract_resume_evidence"],
      }));
    },
    async mapRequirements(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("map_requirements", async () => {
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
      });
    },
    calculateScore(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("calculate_match_score", () => {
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
      });
    },
    async tailorResume(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("tailor_resume", async () => ({
        resumeRewrites: await services.tailorResume(
          state.resumeText,
          requireValue(state.jobProfile, "jobProfile"),
          requireValue(state.requirementMatches, "requirementMatches"),
        ),
        completedNodes: ["tailor_resume"],
      }));
    },
    async generateInterviewKit(
      state: CareerStateType,
    ): Promise<CareerStateUpdate> {
      return captureFailure("generate_interview_kit", async () => ({
        interviewQuestions: await services.generateInterviewKit(
          requireValue(state.jobProfile, "jobProfile"),
          requireValue(state.candidateProfile, "candidateProfile"),
          requireValue(state.requirementMatches, "requirementMatches"),
        ),
        completedNodes: ["generate_interview_kit"],
      }));
    },
    finalizeReport(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("finalize_report", () => {
        const jobProfile = requireValue(state.jobProfile, "jobProfile");
        const score = requireValue(state.scoreBreakdown, "scoreBreakdown");
        requireValue(state.resumeRewrites, "resumeRewrites");
        requireValue(state.interviewQuestions, "interviewQuestions");
        return {
          reportSummary: `${jobProfile.title} 综合匹配度 ${score.total} 分，报告已生成。`,
          reportStatus: "complete",
          completedNodes: ["finalize_report"],
        };
      });
    },
    async answerFollowup(state: CareerStateType): Promise<CareerStateUpdate> {
      return captureFailure("followup_assistant", async () => {
        const question = state.followupQuestion?.trim();
        if (!question) throw new Error("Missing follow-up question");
        const answer = await services.answerFollowup(
          {
            jobProfile: requireValue(state.jobProfile, "jobProfile"),
            candidateProfile: requireValue(
              state.candidateProfile,
              "candidateProfile",
            ),
            requirementMatches: requireValue(
              state.requirementMatches,
              "requirementMatches",
            ),
            scoreBreakdown: requireValue(
              state.scoreBreakdown,
              "scoreBreakdown",
            ),
            resumeRewrites: requireValue(
              state.resumeRewrites,
              "resumeRewrites",
            ),
            interviewQuestions: requireValue(
              state.interviewQuestions,
              "interviewQuestions",
            ),
            reportSummary: requireValue(state.reportSummary, "reportSummary"),
          },
          question,
          state.followupHistory,
        );
        return {
          followupAnswer: answer,
          followupHistory: [{ question, answer }],
          completedNodes: ["followup_assistant"],
        };
      });
    },
    passThrough(): CareerStateUpdate {
      return {};
    },
    markFailed(): CareerStateUpdate {
      return { reportStatus: "failed" };
    },
  };
}
