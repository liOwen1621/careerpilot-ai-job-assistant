import { END, START, StateGraph } from "@langchain/langgraph";

import { createCareerNodes } from "./nodes.js";
import type { CareerAnalysisServices } from "./services.js";
import { CareerState } from "./state.js";

export function createCareerGraph(services: CareerAnalysisServices) {
  const nodes = createCareerNodes(services);
  const routeOnErrors = (
    state: typeof CareerState.State,
    next: string,
  ): string =>
    Object.keys(state.nodeErrors).length > 0 ? "mark_failed" : next;

  return new StateGraph(CareerState)
    .addNode("reset_run", nodes.resetRun)
    .addNode("reset_followup", nodes.resetFollowup)
    .addNode("validate_input", nodes.validateInput)
    .addNode("analyze_job", nodes.analyzeJob)
    .addNode("extract_resume_evidence", nodes.extractResumeEvidence)
    .addNode("map_requirements", nodes.mapRequirements)
    .addNode("calculate_match_score", nodes.calculateScore)
    .addNode("tailor_resume", nodes.tailorResume)
    .addNode("generate_interview_kit", nodes.generateInterviewKit)
    .addNode("finalize_report", nodes.finalizeReport)
    .addNode("followup_assistant", nodes.answerFollowup)
    .addNode("analysis_start", nodes.passThrough)
    .addNode("analysis_gate", nodes.passThrough)
    .addNode("generation_start", nodes.passThrough)
    .addNode("generation_gate", nodes.passThrough)
    .addNode("mark_failed", nodes.markFailed)
    .addConditionalEdges(START, (state) =>
      state.reportStatus === "complete" && state.followupQuestion?.trim()
        ? "reset_followup"
        : "reset_run",
    )
    .addEdge("reset_followup", "followup_assistant")
    .addEdge("reset_run", "validate_input")
    .addConditionalEdges("validate_input", (state) =>
      routeOnErrors(state, "analysis_start"),
    )
    .addEdge("analysis_start", "analyze_job")
    .addEdge("analysis_start", "extract_resume_evidence")
    .addEdge(["analyze_job", "extract_resume_evidence"], "analysis_gate")
    .addConditionalEdges("analysis_gate", (state) =>
      routeOnErrors(state, "map_requirements"),
    )
    .addConditionalEdges("map_requirements", (state) =>
      routeOnErrors(state, "calculate_match_score"),
    )
    .addConditionalEdges("calculate_match_score", (state) =>
      routeOnErrors(state, "generation_start"),
    )
    .addEdge("generation_start", "tailor_resume")
    .addEdge("generation_start", "generate_interview_kit")
    .addEdge(["tailor_resume", "generate_interview_kit"], "generation_gate")
    .addConditionalEdges("generation_gate", (state) =>
      routeOnErrors(state, "finalize_report"),
    )
    .addConditionalEdges("finalize_report", (state) =>
      routeOnErrors(state, END),
    )
    .addEdge("followup_assistant", END)
    .addEdge("mark_failed", END)
    .compile();
}
