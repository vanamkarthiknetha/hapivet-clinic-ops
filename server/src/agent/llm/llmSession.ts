// Provider-neutral contract between the orchestrator and an LLM. Each provider adapter
// keeps the conversation in its own wire format; the orchestrator only sees these types.

export type JsonSchemaObject = { type: "object"; properties?: Record<string, unknown>; required?: string[]; [key: string]: unknown };

export type ToolSpec = { name: string; description: string; input_schema: JsonSchemaObject };
export type ToolCall = { id: string; name: string; input: unknown };
export type ToolResult = { id: string; output: string; isError: boolean };

/** One model reply: its text, plus the tools it wants called (none = it is done). */
export type LlmTurn = { text: string; toolCalls: ToolCall[] };

export interface LlmSession {
  /** Sends the conversation so far and returns the model's next reply. */
  next(): Promise<LlmTurn>;
  /** Adds the results of the previous turn's tool calls to the conversation. */
  addToolResults(results: ToolResult[]): void;
}

export type SessionOptions = { apiKey: string; model: string; system: string; goal: string; tools: ToolSpec[] };
