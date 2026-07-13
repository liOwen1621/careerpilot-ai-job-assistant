import assert from "node:assert/strict";
import test from "node:test";

import {
  CareerInputError,
  MAX_INPUT_CHARS,
  normalizeCareerInput,
} from "./validation.js";

const validResume =
  "教育经历：计算机科学本科。项目经历：基于 LangGraph 和 TypeScript 实现多节点 Agent 工作流，完成结构化输出、工具调用、异常重试与自动化测试。";
const validJobDescription =
  "岗位职责：参与大模型应用与 Agent 工作流开发。岗位要求：熟悉 TypeScript、LangChain 或 LangGraph，理解结构化输出、RAG、工具调用，具备良好的工程实践和沟通能力。";

test("normalizeCareerInput trims outer whitespace and normalizes newlines", () => {
  const result = normalizeCareerInput({
    resumeText: `  ${validResume.replaceAll("。", "。\r\n")}  `,
    jobDescription: `\n${validJobDescription}\n`,
  });

  assert.equal(result.resumeText.startsWith("教育经历"), true);
  assert.equal(result.resumeText.includes("\r"), false);
  assert.equal(result.jobDescription.endsWith("。"), true);
});

test("normalizeCareerInput rejects blank fields before any model call", () => {
  assert.throws(
    () =>
      normalizeCareerInput({
        resumeText: "   ",
        jobDescription: "\n",
      }),
    (error: unknown) => {
      assert.equal(error instanceof CareerInputError, true);
      assert.deepEqual((error as CareerInputError).fields.sort(), [
        "jobDescription",
        "resumeText",
      ]);
      return true;
    },
  );
});

test("normalizeCareerInput rejects content too short for meaningful analysis", () => {
  assert.throws(
    () =>
      normalizeCareerInput({
        resumeText: "只会一点 Python。",
        jobDescription: "招聘 AI 实习生。",
      }),
    CareerInputError,
  );
});

test("normalizeCareerInput rejects content beyond the safe character limit", () => {
  assert.throws(
    () =>
      normalizeCareerInput({
        resumeText: "简".repeat(MAX_INPUT_CHARS + 1),
        jobDescription: validJobDescription,
      }),
    CareerInputError,
  );
});

test("normalizeCareerInput accepts realistic resume and job text", () => {
  const result = normalizeCareerInput({
    resumeText: validResume,
    jobDescription: validJobDescription,
  });

  assert.equal(result.resumeText, validResume);
  assert.equal(result.jobDescription, validJobDescription);
});

test("normalizeCareerInput reports missing runtime fields as input errors", () => {
  assert.throws(
    () => normalizeCareerInput({ resumeText: validResume } as never),
    (error: unknown) => {
      assert.equal(error instanceof CareerInputError, true);
      assert.deepEqual((error as CareerInputError).fields, ["jobDescription"]);
      return true;
    },
  );
});

test("normalizeCareerInput reports non-string runtime fields as input errors", () => {
  assert.throws(
    () =>
      normalizeCareerInput({
        resumeText: 42,
        jobDescription: validJobDescription,
      } as never),
    (error: unknown) => {
      assert.equal(error instanceof CareerInputError, true);
      assert.deepEqual((error as CareerInputError).fields, ["resumeText"]);
      return true;
    },
  );
});
