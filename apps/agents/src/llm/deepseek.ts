import OpenAI from "openai";

import type {
  ChatMessage,
  JsonCompletionClient,
} from "./structured-output.js";

export type DeepSeekConfig = {
  apiKey: string;
  baseURL: string;
  model: string;
};

export type DeepSeekRequest = {
  model: string;
  messages: ChatMessage[];
  response_format: { type: "json_object" };
  thinking: { type: "disabled" };
  max_tokens: number;
  stream: false;
};

export type DeepSeekTransportResponse = {
  content: string;
};

export type DeepSeekTransport = {
  create(request: DeepSeekRequest): Promise<DeepSeekTransportResponse>;
};

export class DeepSeekConfigurationError extends Error {
  constructor() {
    super("未配置 DEEPSEEK_API_KEY，无法启动智能分析。");
    this.name = "DeepSeekConfigurationError";
  }
}

export class DeepSeekRequestError extends Error {
  constructor() {
    super("DeepSeek 请求失败，请稍后重试。");
    this.name = "DeepSeekRequestError";
  }
}

export function resolveDeepSeekConfig(
  environment: Record<string, string | undefined>,
): DeepSeekConfig {
  const apiKey = environment.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw new DeepSeekConfigurationError();
  }

  return {
    apiKey,
    baseURL:
      environment.DEEPSEEK_BASE_URL?.trim() || "https://api.deepseek.com",
    model:
      environment.DEEPSEEK_MODEL?.trim() || "deepseek-v4-flash",
  };
}

export class DeepSeekJsonClient implements JsonCompletionClient {
  constructor(
    private readonly transport: DeepSeekTransport,
    private readonly model: string,
  ) {}

  async completeJson(messages: ChatMessage[]): Promise<string> {
    try {
      const response = await this.transport.create({
        model: this.model,
        messages,
        response_format: { type: "json_object" },
        thinking: { type: "disabled" },
        max_tokens: 4096,
        stream: false,
      });
      return response.content;
    } catch {
      throw new DeepSeekRequestError();
    }
  }
}

export function createDeepSeekJsonClient(
  environment: Record<string, string | undefined> = process.env,
): DeepSeekJsonClient {
  const config = resolveDeepSeekConfig(environment);
  const openai = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
  });
  const transport: DeepSeekTransport = {
    async create(request) {
      const response = await openai.chat.completions.create(
        request as OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming,
      );
      return { content: response.choices[0]?.message.content ?? "" };
    },
  };

  return new DeepSeekJsonClient(transport, config.model);
}
