import Anthropic from "@anthropic-ai/sdk";
import type { LlmSession, LlmTurn, SessionOptions, ToolResult } from "./llmSession";

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;
type ToolDefinition = Anthropic.Beta.Messages.BetaTool;

/** Claude via the Anthropic Messages API. */
export function createAnthropicSession({ apiKey, model, system, goal, tools }: SessionOptions): LlmSession {
  const client = new Anthropic({ apiKey, timeout: 300_000 }); // a hung call must not leave the run "running" for long
  const toolDefinitions = tools as ToolDefinition[];
  const messages: MessageParam[] = [{ role: "user", content: goal }];

  return {
    async next(): Promise<LlmTurn> {
      const response = await client.beta.messages.create({
        model,
        max_tokens: 16000,
        system,
        tools: toolDefinitions,
        messages,
        output_config: { effort: "medium" },
        // If a safety classifier declines, the API retries on a suitable fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      });
      messages.push({ role: "assistant", content: response.content }); // keep every block (incl. thinking) for the next turn

      if (response.stop_reason === "refusal") throw new Error("Claude declined this request.");
      if (response.stop_reason === "max_tokens") throw new Error("Claude's response was cut off (max_tokens).");

      return {
        text: response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n").trim(),
        toolCalls: response.content
          .filter((block): block is ToolUseBlock => block.type === "tool_use")
          .map((block) => ({ id: block.id, name: block.name, input: block.input })),
      };
    },

    addToolResults(results: ToolResult[]) {
      // All results of one turn go back in a single user message.
      messages.push({
        role: "user",
        content: results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.output, is_error: r.isError })),
      });
    },
  };
}
