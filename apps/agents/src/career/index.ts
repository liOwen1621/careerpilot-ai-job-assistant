import { createDeepSeekJsonClient } from "../llm/deepseek.js";
import type {
  ChatMessage,
  JsonCompletionClient,
} from "../llm/structured-output.js";
import { createCareerGraph } from "./graph.js";
import { createDeepSeekCareerServices } from "./services.js";

let client: JsonCompletionClient | undefined;

const lazyDeepSeekClient: JsonCompletionClient = {
  completeJson(messages: ChatMessage[]) {
    client ??= createDeepSeekJsonClient();
    return client.completeJson(messages);
  },
};

export const graph = createCareerGraph(
  createDeepSeekCareerServices(lazyDeepSeekClient),
);
