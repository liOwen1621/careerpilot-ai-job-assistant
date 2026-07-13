import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";

import {
  StructuredOutputError,
  invokeStructured,
  type JsonCompletionClient,
} from "./structured-output.js";

const ResultSchema = z.object({
  title: z.string().min(1),
  score: z.number().min(0).max(100),
});

test("invokeStructured returns a valid first response without retrying", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return '{"title":"AI 应用开发实习生","score":88}';
    },
  };

  const result = await invokeStructured({
    client,
    schema: ResultSchema,
    nodeName: "analyze_job",
    messages: [{ role: "user", content: "分析岗位" }],
  });

  assert.deepEqual(result, { title: "AI 应用开发实习生", score: 88 });
  assert.equal(calls, 1);
});

test("invokeStructured retries once with validation feedback", async () => {
  const requests: string[] = [];
  const responses = [
    '{"title":"AI 应用开发实习生","score":120}',
    '{"title":"AI 应用开发实习生","score":92}',
  ];
  const client: JsonCompletionClient = {
    async completeJson(messages) {
      requests.push(messages.at(-1)?.content ?? "");
      return responses.shift() ?? "{}";
    },
  };

  const result = await invokeStructured({
    client,
    schema: ResultSchema,
    nodeName: "analyze_job",
    messages: [{ role: "user", content: "分析岗位" }],
  });

  assert.equal(result.score, 92);
  assert.equal(requests.length, 2);
  assert.match(requests[1] ?? "", /校验失败/);
});

test("invokeStructured reports the failing node after two invalid responses", async () => {
  let calls = 0;
  const client: JsonCompletionClient = {
    async completeJson() {
      calls += 1;
      return "{}";
    },
  };

  await assert.rejects(
    () =>
      invokeStructured({
        client,
        schema: ResultSchema,
        nodeName: "extract_resume_evidence",
        messages: [{ role: "user", content: "分析简历" }],
      }),
    (error: unknown) => {
      assert.equal(error instanceof StructuredOutputError, true);
      assert.equal(
        (error as StructuredOutputError).nodeName,
        "extract_resume_evidence",
      );
      return true;
    },
  );
  assert.equal(calls, 2);
});

test("invokeStructured treats malformed JSON as a retryable validation error", async () => {
  const responses = ["not-json", '{"title":"修复后结果","score":75}'];
  const client: JsonCompletionClient = {
    async completeJson() {
      return responses.shift() ?? "{}";
    },
  };

  const result = await invokeStructured({
    client,
    schema: ResultSchema,
    nodeName: "tailor_resume",
    messages: [{ role: "user", content: "优化简历" }],
  });

  assert.equal(result.score, 75);
});
