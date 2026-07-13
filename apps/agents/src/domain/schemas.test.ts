import assert from "node:assert/strict";
import test from "node:test";

import {
  CandidateProfileSchema,
  InterviewQuestionSchema,
  JobProfileSchema,
  RequirementMatchSchema,
  ResumeRewriteSchema,
} from "./schemas.js";

test("JobProfileSchema accepts a weighted job profile", () => {
  const result = JobProfileSchema.safeParse({
    title: "AI 应用开发实习生",
    summary: "负责基于大模型构建可落地的智能应用。",
    requirements: [
      {
        id: "req-1",
        category: "skill",
        description: "熟悉 LangGraph 或类似 Agent 框架",
        weight: 30,
        mustHave: true,
      },
    ],
  });

  assert.equal(result.success, true);
});

test("JobProfileSchema rejects an out-of-range requirement weight", () => {
  const result = JobProfileSchema.safeParse({
    title: "AI 应用开发实习生",
    summary: "负责大模型应用开发。",
    requirements: [
      {
        id: "req-1",
        category: "skill",
        description: "熟悉 LangGraph",
        weight: 120,
        mustHave: true,
      },
    ],
  });

  assert.equal(result.success, false);
});

test("CandidateProfileSchema requires every evidence item to quote the resume", () => {
  const result = CandidateProfileSchema.safeParse({
    summary: "有 Agent 应用开发经验。",
    evidence: [
      {
        id: "ev-1",
        statement: "实现过 LangGraph 多节点工作流",
        sourceQuote: "",
        skills: ["LangGraph", "TypeScript"],
      },
    ],
  });

  assert.equal(result.success, false);
});

test("RequirementMatchSchema rejects a strong match without evidence", () => {
  const result = RequirementMatchSchema.safeParse({
    requirementId: "req-1",
    level: "strong",
    evidenceIds: [],
    explanation: "候选人完全符合要求。",
    confidence: 0.95,
  });

  assert.equal(result.success, false);
});

test("RequirementMatchSchema accepts a missing match without evidence", () => {
  const result = RequirementMatchSchema.safeParse({
    requirementId: "req-1",
    level: "missing",
    evidenceIds: [],
    explanation: "简历中没有可引用的相关经历。",
    confidence: 0.9,
  });

  assert.equal(result.success, true);
});

test("ResumeRewriteSchema preserves original text and rationale", () => {
  const result = ResumeRewriteSchema.safeParse({
    section: "项目经历",
    original: "做了一个聊天机器人。",
    rewritten:
      "基于 LangGraph 设计 5 节点 Agent 工作流，实现岗位解析与结构化结果生成。",
    reason: "补充技术方案、动作和可验证产出。",
  });

  assert.equal(result.success, true);
});

test("InterviewQuestionSchema requires answer guidance", () => {
  const result = InterviewQuestionSchema.safeParse({
    question: "为什么选择 LangGraph？",
    focus: "考察 Agent 编排能力",
    answerFramework: [],
    evidenceIds: ["ev-1"],
  });

  assert.equal(result.success, false);
});
