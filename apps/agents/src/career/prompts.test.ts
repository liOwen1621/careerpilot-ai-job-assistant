import assert from "node:assert/strict";
import test from "node:test";

import {
  followupPrompt,
  interviewKitPrompt,
  jobAnalysisPrompt,
  requirementMappingPrompt,
  resumeEvidencePrompt,
  resumeTailoringPrompt,
} from "./prompts.js";

const job = {
  title: "AI 实习生",
  summary: "开发 AI 应用",
  requirements: [
    { id: "req-1", category: "skill" as const, description: "TypeScript", weight: 100, mustHave: true },
  ],
};
const candidate = {
  summary: "有项目经验",
  evidence: [
    { id: "ev-1", statement: "开发应用", sourceQuote: "开发应用", skills: ["TypeScript"] },
  ],
};
const matches = [
  { requirementId: "req-1", level: "strong" as const, evidenceIds: ["ev-1"], explanation: "直接证据", confidence: 0.9 },
];

test("job analysis prompt states every required output field", () => {
  const prompt = jobAnalysisPrompt("测试岗位描述");

  for (const field of ["category", "description", "mustHave", "weight"]) {
    assert.match(prompt, new RegExp(`"${field}"`));
  }
});

test("resume evidence prompt states every required output field", () => {
  const prompt = resumeEvidencePrompt("测试简历内容");

  for (const field of ["summary", "statement", "sourceQuote", "skills"]) {
    assert.match(prompt, new RegExp(`"${field}"`));
  }
});

test("downstream prompts state their complete output shapes", () => {
  const mapping = requirementMappingPrompt(job, candidate);
  const tailoring = resumeTailoringPrompt("开发应用", job, matches);
  const interview = interviewKitPrompt(job, candidate, matches);
  const followup = followupPrompt({}, "怎么回答？", []);

  for (const field of ["matches", "requirementId", "level", "evidenceIds", "explanation", "confidence"]) {
    assert.match(mapping, new RegExp(`"${field}"`));
  }
  for (const field of ["rewrites", "section", "original", "rewritten", "reason"]) {
    assert.match(tailoring, new RegExp(`"${field}"`));
  }
  for (const field of ["questions", "question", "focus", "answerFramework", "evidenceIds"]) {
    assert.match(interview, new RegExp(`"${field}"`));
  }
  assert.match(followup, /"answer"/);
});
