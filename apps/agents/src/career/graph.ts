import { END, START, StateGraph } from "@langchain/langgraph";

import { createCareerNodes } from "./nodes.js";
import type { CareerAnalysisServices } from "./services.js";
import { CareerState } from "./state.js";

export function createCareerGraph(services: CareerAnalysisServices) {
  const nodes = createCareerNodes(services);

  return new StateGraph(CareerState)
    .addNode("validate_input", nodes.validateInput)
    .addNode("analyze_job", nodes.analyzeJob)
    .addNode("extract_resume_evidence", nodes.extractResumeEvidence)
    .addNode("map_requirements", nodes.mapRequirements)
    .addNode("calculate_match_score", nodes.calculateScore)
    .addNode("tailor_resume", nodes.tailorResume)
    .addNode("generate_interview_kit", nodes.generateInterviewKit)
    .addNode("finalize_report", nodes.finalizeReport)
    .addEdge(START, "validate_input")
    .addEdge("validate_input", "analyze_job")
    .addEdge("validate_input", "extract_resume_evidence")
    .addEdge(["analyze_job", "extract_resume_evidence"], "map_requirements")
    .addEdge("map_requirements", "calculate_match_score")
    .addEdge("calculate_match_score", "tailor_resume")
    .addEdge("calculate_match_score", "generate_interview_kit")
    .addEdge(["tailor_resume", "generate_interview_kit"], "finalize_report")
    .addEdge("finalize_report", END)
    .compile();
}
