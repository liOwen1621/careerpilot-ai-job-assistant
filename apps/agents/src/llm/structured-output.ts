import { z } from "zod";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type JsonCompletionClient = {
  completeJson(messages: ChatMessage[]): Promise<string>;
};

export class StructuredOutputError extends Error {
  readonly nodeName: string;

  constructor(nodeName: string) {
    super(`节点 ${nodeName} 连续两次返回了不符合要求的结构化结果。`);
    this.name = "StructuredOutputError";
    this.nodeName = nodeName;
  }
}

type InvokeStructuredOptions<T> = {
  client: JsonCompletionClient;
  schema: z.ZodType<T>;
  nodeName: string;
  messages: ChatMessage[];
};

type ParseResult<T> =
  | { success: true; value: T }
  | { success: false; feedback: string };

function parseStructured<T>(raw: string, schema: z.ZodType<T>): ParseResult<T> {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { success: false, feedback: "响应不是合法 JSON。" };
  }

  const parsed = schema.safeParse(json);
  if (parsed.success) {
    return { success: true, value: parsed.data };
  }

  const feedback = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("；");
  return { success: false, feedback };
}

export async function invokeStructured<T>({
  client,
  schema,
  nodeName,
  messages,
}: InvokeStructuredOptions<T>): Promise<T> {
  const firstRaw = await client.completeJson(messages);
  const firstParsed = parseStructured(firstRaw, schema);
  if (firstParsed.success) {
    return firstParsed.value;
  }

  const correctionMessages: ChatMessage[] = [
    ...messages,
    { role: "assistant", content: firstRaw },
    {
      role: "user",
      content: `上一次 JSON 校验失败：${firstParsed.feedback}。请只返回修正后的 JSON 对象，不要添加 Markdown。`,
    },
  ];
  const secondRaw = await client.completeJson(correctionMessages);
  const secondParsed = parseStructured(secondRaw, schema);
  if (secondParsed.success) {
    return secondParsed.value;
  }

  throw new StructuredOutputError(nodeName);
}
