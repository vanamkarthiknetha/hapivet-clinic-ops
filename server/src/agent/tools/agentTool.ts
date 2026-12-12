import { z } from "zod";
import type { ToolSource } from "../agentRunRepository";
import type { JsonSchemaObject, ToolSpec } from "../llm/llmSession";

/**
 * The one shape the orchestrator knows about. Local tools (scraper, API) and
 * remote MCP tools are all adapted to it, so the orchestrator never cares where a tool lives.
 */
export type AgentTool = {
  source: ToolSource;
  definition: ToolSpec;
  run: (input: unknown) => Promise<string>;
};

/**
 * Builds a local tool from a zod schema. The schema is written once and used twice:
 * as the JSON schema the model sees, and to validate the input the model sends back.
 */
export function defineTool<Input extends z.ZodObject>(spec: {
  name: string;
  description: string;
  source: ToolSource;
  input: Input;
  run: (input: z.infer<Input>) => Promise<unknown>;
}): AgentTool {
  return {
    source: spec.source,
    definition: { name: spec.name, description: spec.description, input_schema: toInputSchema(z.toJSONSchema(spec.input)) },
    run: async (input) => JSON.stringify(await spec.run(spec.input.parse(input))),
  };
}

/** Normalises a JSON schema (from zod or from an MCP server) into a tool input schema. */
export function toInputSchema(jsonSchema: object): JsonSchemaObject {
  const { $schema: _metaSchemaUrl, ...schema } = jsonSchema as Record<string, unknown>;
  return { ...schema, type: "object" };
}
