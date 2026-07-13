import assert from "node:assert/strict";
import test from "node:test";

import {
  DeepSeekConfigurationError,
  DeepSeekJsonClient,
  DeepSeekRequestError,
  resolveDeepSeekConfig,
  type DeepSeekTransport,
} from "./deepseek.js";

test("resolveDeepSeekConfig uses the current official model and endpoint", () => {
  const config = resolveDeepSeekConfig({
    DEEPSEEK_API_KEY: "test-key",
  });

  assert.deepEqual(config, {
    apiKey: "test-key",
    baseURL: "https://api.deepseek.com",
    model: "deepseek-v4-flash",
  });
});

test("resolveDeepSeekConfig allows explicit endpoint and model overrides", () => {
  const config = resolveDeepSeekConfig({
    DEEPSEEK_API_KEY: "test-key",
    DEEPSEEK_BASE_URL: "https://example.test/deepseek",
    DEEPSEEK_MODEL: "deepseek-v4-pro",
  });

  assert.equal(config.baseURL, "https://example.test/deepseek");
  assert.equal(config.model, "deepseek-v4-pro");
});

test("resolveDeepSeekConfig rejects a missing API key", () => {
  assert.throws(() => resolveDeepSeekConfig({}), DeepSeekConfigurationError);
});

test("DeepSeekJsonClient requests JSON with thinking explicitly disabled", async () => {
  let capturedRequest: Parameters<DeepSeekTransport["create"]>[0] | undefined;
  const transport: DeepSeekTransport = {
    async create(request) {
      capturedRequest = request;
      return { content: '{"title":"AI 应用开发实习生"}' };
    },
  };
  const client = new DeepSeekJsonClient(transport, "deepseek-v4-flash");

  const content = await client.completeJson([
    { role: "user", content: "分析岗位" },
  ]);

  assert.equal(content, '{"title":"AI 应用开发实习生"}');
  assert.equal(capturedRequest?.model, "deepseek-v4-flash");
  assert.deepEqual(capturedRequest?.response_format, { type: "json_object" });
  assert.deepEqual(capturedRequest?.thinking, { type: "disabled" });
  assert.equal(capturedRequest?.stream, false);
  assert.equal(capturedRequest?.max_tokens, 4096);
});

test("DeepSeekJsonClient maps transport errors without leaking secrets", async () => {
  const transport: DeepSeekTransport = {
    async create() {
      throw new Error("Authorization failed for sk-secret-value");
    },
  };
  const client = new DeepSeekJsonClient(transport, "deepseek-v4-flash");

  await assert.rejects(
    () => client.completeJson([{ role: "user", content: "分析岗位" }]),
    (error: unknown) => {
      assert.equal(error instanceof DeepSeekRequestError, true);
      assert.equal(String(error).includes("sk-secret-value"), false);
      return true;
    },
  );
});
