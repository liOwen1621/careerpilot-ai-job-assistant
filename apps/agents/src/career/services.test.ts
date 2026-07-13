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
    JSON.stringify({ answer: "先说明图状态，再解释并行节点与失败恢复。" }),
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
  const followupAnswer = await services.answerFollowup(
    {
      jobProfile: job,
      candidateProfile: candidate,
      requirementMatches,
      scoreBreakdown: { total: 100, items: [] },
      resumeRewrites,
      interviewQuestions,
      reportSummary: "综合匹配度 100 分",
    },
    "如何介绍这个项目？",
    [],
  );

  assert.equal(job.requirements.length, 1);
  assert.equal(candidate.evidence[0]?.sourceQuote.includes("LangGraph"), true);
  assert.equal(requirementMatches[0]?.level, "strong");
  assert.equal(resumeRewrites.length, 1);
  assert.equal(interviewQuestions.length, 6);
  assert.match(followupAnswer, /并行节点/);
  assert.equal(prompts.every((prompt) => prompt.includes("JSON")), true);
});

test("job analysis retries duplicate requirement IDs", async () => {
  let calls = 0;
  const duplicate = {
    title: "AI 实习生",
    summary: "Agent 开发",
    requirements: [
      { id: "req-1", category: "skill", description: "A", weight: 50, mustHave: true },
      { id: "req-1", category: "skill", description: "B", weight: 50, mustHave: false },
    ],
  };
  const valid = { ...duplicate, requirements: [
    duplicate.requirements[0],
    { ...duplicate.requirements[1], id: "req-2" },
  ] };
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return JSON.stringify(calls === 1 ? duplicate : valid);
    },
  };

  const result = await createDeepSeekCareerServices(client).analyzeJob("JD");

  assert.equal(calls, 2);
  assert.deepEqual(result.requirements.map((item) => item.id), ["req-1", "req-2"]);
});

test("resume evidence retries a fabricated source quote", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return JSON.stringify({
        summary: "有 Agent 经验",
        evidence: [{
          id: "ev-1",
          statement: "实现 Agent 工作流",
          sourceQuote: calls === 1 ? "简历中不存在的句子" : "使用 LangGraph 实现 Agent 工作流",
          skills: ["LangGraph"],
        }],
      });
    },
  };

  const result = await createDeepSeekCareerServices(client)
    .extractResumeEvidence("使用 LangGraph 实现 Agent 工作流");

  assert.equal(calls, 2);
  assert.equal(result.evidence[0]?.sourceQuote, "使用 LangGraph 实现 Agent 工作流");
});

test("requirement mapping retries unknown and incomplete IDs", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return JSON.stringify({ matches: calls === 1 ? [{
        requirementId: "unknown",
        level: "strong",
        evidenceIds: ["unknown-evidence"],
        explanation: "错误引用",
        confidence: 0.9,
      }] : [{
        requirementId: "req-1",
        level: "strong",
        evidenceIds: ["ev-1"],
        explanation: "直接证据",
        confidence: 0.9,
      }] });
    },
  };
  const services = createDeepSeekCareerServices(client);

  const result = await services.mapRequirements(
    {
      title: "AI 实习生",
      summary: "Agent 开发",
      requirements: [{ id: "req-1", category: "skill", description: "LangGraph", weight: 100, mustHave: true }],
    },
    {
      summary: "有经验",
      evidence: [{ id: "ev-1", statement: "实现工作流", sourceQuote: "使用 LangGraph", skills: ["LangGraph"] }],
    },
  );

  assert.equal(calls, 2);
  assert.equal(result[0]?.requirementId, "req-1");
});

test("resume tailoring retries an original passage absent from the resume", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return JSON.stringify({ rewrites: [{
        section: "项目经历",
        original: calls === 1 ? "捏造的原文" : "实现 Agent 工作流",
        rewritten: "基于 LangGraph 实现 Agent 工作流",
        reason: "突出框架",
      }] });
    },
  };
  const services = createDeepSeekCareerServices(client);

  await services.tailorResume(
    "实现 Agent 工作流",
    { title: "AI 实习生", summary: "Agent", requirements: [{ id: "req-1", category: "skill", description: "Agent", weight: 100, mustHave: true }] },
    [{ requirementId: "req-1", level: "missing", evidenceIds: [], explanation: "缺失", confidence: 0.9 }],
  );

  assert.equal(calls, 2);
});

test("interview kit retries evidence IDs absent from the candidate profile", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return JSON.stringify({ questions: Array.from({ length: 6 }, (_, index) => ({
        question: `问题 ${index + 1}`,
        focus: "Agent",
        answerFramework: ["背景", "方案", "结果"],
        evidenceIds: calls === 1 ? ["unknown"] : ["ev-1"],
      })) });
    },
  };
  const services = createDeepSeekCareerServices(client);

  await services.generateInterviewKit(
    { title: "AI 实习生", summary: "Agent", requirements: [{ id: "req-1", category: "skill", description: "Agent", weight: 100, mustHave: true }] },
    { summary: "有经验", evidence: [{ id: "ev-1", statement: "实现 Agent", sourceQuote: "实现 Agent", skills: ["Agent"] }] },
    [{ requirementId: "req-1", level: "strong", evidenceIds: ["ev-1"], explanation: "匹配", confidence: 0.9 }],
  );

  assert.equal(calls, 2);
});
