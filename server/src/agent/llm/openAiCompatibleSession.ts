import OpenAI from "openai";
import type { LlmSession, LlmTurn, SessionOptions, ToolResult } from "./llmSession";

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;
type ToolDefinition = OpenAI.Chat.Completions.ChatCompletionTool;

/**
 * Any OpenAI-compatible Chat Completions API: OpenAI itself, or Gemini through
 * Google's OpenAI-compatible endpoint (pass its baseURL).
 */
export function createOpenAiCompatibleSession(
  { apiKey, model, system, goal, tools }: SessionOptions,
  baseURL?: string,
): LlmSession {
  const client = new OpenAI({ apiKey, baseURL, timeout: 120_000 }); // a hung call must not leave the run "running" for long
  const toolDefinitions: ToolDefinition[] = tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: portableSchema(tool.input_schema) },
  }));
  const messages: Message[] = [
    { role: "system", content: system },
    { role: "user", content: goal },
  ];

  return {
    async next(): Promise<LlmTurn> {
      const completion = await client.chat.completions.create({ model, messages, tools: toolDefinitions });
      const choice = completion.choices[0];
      if (!choice) throw new Error("The model returned no answer.");
      if (choice.finish_reason === "length") throw new Error("The model's response was cut off (token limit).");

      messages.push(choice.message);
      const functionCalls = (choice.message.tool_calls ?? []).filter((call) => call.type === "function");
      return {
        text: (choice.message.content ?? "").trim(),
        toolCalls: functionCalls.map((call, index) => ({
          id: call.id || `call_${index}`,
          name: call.function.name,
          input: parseArguments(call.function.arguments),
        })),
      };
    },

    addToolResults(results: ToolResult[]) {
      for (const result of results) {
        messages.push({ role: "tool", tool_call_id: result.id, content: result.isError ? `ERROR: ${result.output}` : result.output });
      }
    },
  };
}

/** Invalid JSON becomes {} - the tool's own zod validation then reports a clear error to the model. */
function parseArguments(json: string): unknown {
  try {
    return JSON.parse(json || "{}");
  } catch {
    return {};
  }
}

const PORTABLE_KEYWORDS = new Set(["type", "description", "enum", "properties", "required", "items"]);

/**
 * Keeps only JSON-schema keywords every provider accepts (Gemini rejects e.g. additionalProperties).
 * Input is still fully validated by each tool, so nothing is lost by sending a simpler schema.
 */
function portableSchema(schema: unknown): Record<string, unknown> {
  if (typeof schema !== "object" || schema === null) return {};
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (!PORTABLE_KEYWORDS.has(key)) continue;
    if (key === "properties") {
      result.properties = Object.fromEntries(Object.entries(value as object).map(([name, prop]) => [name, portableSchema(prop)]));
    } else if (key === "items") {
      result.items = portableSchema(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}
