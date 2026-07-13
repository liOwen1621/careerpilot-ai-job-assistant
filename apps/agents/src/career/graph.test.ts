import assert from "node:assert/strict";
import test from "node:test";

import type {
  CandidateProfile,
  InterviewQuestion,
  JobProfile,
  RequirementMatch,
  ResumeRewrite,
} from "../domain/schemas.js";
import { createCareerGraph } from "./graph.js";
import type { CareerAnalysisServices } from "./services.js";

const resumeText =
  "教育经历：计算机科学本科。项目经历：基于 LangGraph 和 TypeScript 实现多节点 Agent 工作流，完成结构化输出、工具调用、异常重试与自动化测试。";
const jobDescription =
  "岗位职责：参与大模型应用与 Agent 工作流开发。岗位要求：熟悉 TypeScript、LangChain 或 LangGraph，理解结构化输出、RAG、工具调用，具备良好的工程实践和沟通能力。";

const jobProfile: JobProfile = {
  title: "AI 应用开发实习生",
  summary: "负责大模型应用和 Agent 工作流开发。",
  requirements: [
    {
      id: "req-agent",
      category: "skill",
      description: "熟悉 LangGraph",
      weight: 60,
      mustHave: true,
    },
    {
      id: "req-rag",
      category: "skill",
      description: "理解 RAG",
      weight: 40,
      mustHave: false,
    },
  ],
};

const candidateProfile: CandidateProfile = {
  summary: "有 Agent 工程实践，RAG 证据不足。",
  evidence: [
    {
      id: "ev-agent",
      statement: "实现过 LangGraph 多节点工作流",
      sourceQuote: "基于 LangGraph 和 TypeScript 实现多节点 Agent 工作流",
      skills: ["LangGraph", "TypeScript"],
    },
  ],
};

const matches: RequirementMatch[] = [
  {
    requirementId: "req-agent",
    level: "strong",
    evidenceIds: ["ev-agent"],
    explanation: "有直接项目证据。",
    confidence: 0.95,
  },
  {
    requirementId: "req-rag",
    level: "missing",
    evidenceIds: [],
    explanation: "没有 RAG 项目证据。",
    confidence: 0.9,
  },
];

const rewrites: ResumeRewrite[] = [
  {
    section: "项目经历",
    original: "实现多节点 Agent 工作流。",
    rewritten: "基于 LangGraph 编排多节点 Agent 工作流并加入结构化校验。",
    reason: "突出框架、工作流和工程保障。",
  },
];

const questions: InterviewQuestion[] = Array.from({ length: 6 }, (_, index) => ({
  question: `定制面试题 ${index + 1}`,
  focus: "Agent 工程能力",
  answerFramework: ["说明背景", "解释方案", "总结结果"],
  evidenceIds: ["ev-agent"],
}));

function createServices(trace: string[]): CareerAnalysisServices {
  return {
    async analyzeJob() {
      trace.push("job:start");
      await new Promise((resolve) => setTimeout(resolve, 10));
      trace.push("job:end");
      return jobProfile;
    },
    async extractResumeEvidence() {
      trace.push("resume:start");
      await new Promise((resolve) => setTimeout(resolve, 10));
      trace.push("resume:end");
      return candidateProfile;
    },
    async mapRequirements() {
      trace.push("mapping");
      return matches;
    },
    async tailorResume() {
      trace.push("rewrite:start");
      await new Promise((resolve) => setTimeout(resolve, 10));
      trace.push("rewrite:end");
      return rewrites;
    },
    async generateInterviewKit() {
      trace.push("interview:start");
      await new Promise((resolve) => setTimeout(resolve, 10));
      trace.push("interview:end");
      return questions;
    },
    async answerFollowup(_context, question) {
      trace.push("followup");
      return `基于当前报告回答：${question}`;
    },
  };
}

test("Career graph runs both analysis and generation branches in parallel", async () => {
  const trace: string[] = [];
  const graph = createCareerGraph(createServices(trace));

  const result = await graph.invoke({ resumeText, jobDescription });

  assert.equal(trace.indexOf("resume:start") < trace.indexOf("job:end"), true);
  assert.equal(trace.indexOf("job:start") < trace.indexOf("resume:end"), true);
  assert.equal(trace.indexOf("mapping") > trace.indexOf("job:end"), true);
  assert.equal(trace.indexOf("mapping") > trace.indexOf("resume:end"), true);
  assert.equal(
    trace.indexOf("interview:start") < trace.indexOf("rewrite:end"),
    true,
  );
  assert.equal(
    trace.indexOf("rewrite:start") < trace.indexOf("interview:end"),
    true,
  );
  assert.equal(result.scoreBreakdown?.total, 60);
  assert.equal(result.resumeRewrites?.length, 1);
  assert.equal(result.interviewQuestions?.length, 6);
  assert.equal(result.reportStatus, "complete");
});

test("Career graph validates input before calling analysis services", async () => {
  const trace: string[] = [];
  const graph = createCareerGraph(createServices(trace));

  const result = await graph.invoke({
    resumeText: "太短",
    jobDescription: "也太短",
  });

  assert.deepEqual(trace, []);
  assert.equal(result.reportStatus, "failed");
  assert.match(result.nodeErrors?.validate_input ?? "", /足够的信息/);
});

test("Career graph exposes a failed parallel node without producing a report", async () => {
  const trace: string[] = [];
  const services = createServices(trace);
  services.extractResumeEvidence = async () => {
    trace.push("resume:failed");
    throw new Error("model unavailable");
  };
  const graph = createCareerGraph(services);

  const result = await graph.invoke({ resumeText, jobDescription });

  assert.equal(trace.includes("mapping"), false);
  assert.equal(trace.includes("rewrite:start"), false);
  assert.equal(result.reportStatus, "failed");
  assert.equal(result.nodeErrors?.extract_resume_evidence.length > 0, true);
  assert.equal(result.reportSummary, undefined);
});

test("Career graph exposes completed node names for the progress UI", async () => {
  const graph = createCareerGraph(createServices([]));

  const result = await graph.invoke({ resumeText, jobDescription });

  assert.deepEqual(new Set(result.completedNodes), new Set([
    "validate_input",
    "analyze_job",
    "extract_resume_evidence",
    "map_requirements",
    "calculate_match_score",
    "tailor_resume",
    "generate_interview_kit",
    "finalize_report",
  ]));
});

test("Career graph clears prior errors and progress before a successful retry", async () => {
  const graph = createCareerGraph(createServices([]));
  const failed = await graph.invoke({
    resumeText: "太短",
    jobDescription: "也太短",
  });

  const retried = await graph.invoke({
    resumeText,
    jobDescription,
    nodeErrors: failed.nodeErrors,
    completedNodes: failed.completedNodes,
  });

  assert.equal(retried.reportStatus, "complete");
  assert.deepEqual(retried.nodeErrors, {});
  assert.equal(retried.completedNodes.length, 8);
});

test("Career graph answers a follow-up from the completed report state", async () => {
  const trace: string[] = [];
  const graph = createCareerGraph(createServices(trace));
  const report = await graph.invoke({ resumeText, jobDescription });
  trace.length = 0;

  const followedUp = await graph.invoke({
    ...report,
    followupQuestion: "如何回答 LangGraph 项目难点？",
  });

  assert.deepEqual(trace, ["followup"]);
  assert.match(followedUp.followupAnswer ?? "", /LangGraph 项目难点/);
  assert.deepEqual(followedUp.followupHistory, [
    {
      question: "如何回答 LangGraph 项目难点？",
      answer: "基于当前报告回答：如何回答 LangGraph 项目难点？",
    },
  ]);
  assert.equal(followedUp.reportStatus, "complete");
});

test("Career graph clears a failed follow-up before retrying it", async () => {
  const services = createServices([]);
  let attempts = 0;
  services.answerFollowup = async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("temporary failure");
    return "重试成功";
  };
  const graph = createCareerGraph(services);
  const report = await graph.invoke({ resumeText, jobDescription });
  const failed = await graph.invoke({ ...report, followupQuestion: "第一次追问" });
  const retried = await graph.invoke({ ...failed, followupQuestion: "重新追问" });

  assert.equal(attempts, 2);
  assert.deepEqual(retried.nodeErrors, {});
  assert.equal(retried.followupAnswer, "重试成功");
  assert.deepEqual(retried.followupHistory, [
    { question: "重新追问", answer: "重试成功" },
  ]);
});
