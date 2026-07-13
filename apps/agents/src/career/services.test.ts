import assert from "node:assert/strict";
import test from "node:test";

import type { JsonCompletionClient } from "../llm/structured-output.js";
import { createDeepSeekCareerServices } from "./services.js";

test("DeepSeek career services produce all structured analysis artifacts", async () => {
  const prompts: string[] = [];
  const responses = [
    JSON.stringify({
      title: "AI 应用开发实习生",
      summary: "负责 Agent 应用开发。",
      requirements: [
        {
          id: "req-1",
          category: "skill",
          description: "熟悉 LangGraph",
          weight: 100,
          mustHave: true,
        },
      ],
    }),
    JSON.stringify({
      summary: "具备 LangGraph 项目经验。",
      evidence: [
        {
          id: "ev-1",
          statement: "实现 Agent 工作流",
          sourceQuote: "使用 LangGraph 实现 Agent 工作流",
          skills: ["LangGraph"],
        },
      ],
    }),
    JSON.stringify({
      matches: [
        {
          requirementId: "req-1",
          level: "strong",
          evidenceIds: ["ev-1"],
          explanation: "直接证据。",
          confidence: 0.95,
        },
      ],
    }),
    JSON.stringify({
      rewrites: [
        {
          section: "项目经历",
          original: "实现 Agent 工作流",
          rewritten: "基于 LangGraph 编排 Agent 工作流",
          reason: "补充技术框架。",
        },
      ],
    }),
    JSON.stringify({
      questions: Array.from({ length: 6 }, (_, index) => ({
        question: `问题 ${index + 1}`,
        focus: "Agent 工程能力",
        answerFramework: ["背景", "方案", "结果"],
        evidenceIds: ["ev-1"],
      })),
    }),
  ];
  const client: JsonCompletionClient = {
    async completeJson(messages) {
      prompts.push(messages.map((message) => message.content).join("\n"));
      return responses.shift() ?? "{}";
    },
  };
  const services = createDeepSeekCareerServices(client);

  const job = await services.analyzeJob("包含 LangGraph 要求的岗位 JD");
  const candidate = await services.extractResumeEvidence(
    "使用 LangGraph 实现 Agent 工作流",
  );
  const requirementMatches = await services.mapRequirements(job, candidate);
  const resumeRewrites = await services.tailorResume(
    "实现 Agent 工作流",
    job,
    requirementMatches,
  );
  const interviewQuestions = await services.generateInterviewKit(
    job,
    candidate,
    requirementMatches,
  );

  assert.equal(job.requirements.length, 1);
  assert.equal(candidate.evidence[0]?.sourceQuote.includes("LangGraph"), true);
  assert.equal(requirementMatches[0]?.level, "strong");
  assert.equal(resumeRewrites.length, 1);
  assert.equal(interviewQuestions.length, 6);
  assert.equal(prompts.every((prompt) => prompt.includes("JSON")), true);
});
