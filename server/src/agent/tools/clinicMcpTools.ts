// Agent tool #3 - the MCP connector. The orchestrator is an MCP *client*: it starts the
// clinic MCP server as a child process (stdio transport), asks it which tools it offers,
// and adapts each one to the AgentTool shape.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { toInputSchema, type AgentTool } from "./agentTool";

const MCP_SERVER_ENTRY = fileURLToPath(new URL("../../mcp/clinicMcpServer.ts", import.meta.url));

export type ClinicMcpConnection = { tools: AgentTool[]; close: () => Promise<void> };

export async function connectClinicMcp(): Promise<ClinicMcpConnection> {
  const client = new Client({ name: "clinic-orchestrator", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath, // node
      args: ["--import", "tsx", MCP_SERVER_ENTRY],
      env: definedEnvironment(), // the child needs DATABASE_URL etc.
      stderr: "inherit",
    }),
  );

  const { tools } = await client.listTools();
  return {
    tools: tools.map((tool) => ({
      source: "mcp",
      definition: { name: tool.name, description: tool.description ?? "", input_schema: toInputSchema(tool.inputSchema) },
      run: async (input) => {
        const result = await client.callTool({ name: tool.name, arguments: input as Record<string, unknown> });
        const text = textOf(result.content);
        if (result.isError) throw new Error(text || `MCP tool ${tool.name} failed`);
        return text;
      },
    })),
    close: () => client.close(),
  };
}

function textOf(content: unknown): string {
  return (Array.isArray(content) ? content : [])
    .filter((part): part is { type: "text"; text: string } => part?.type === "text")
    .map((part) => part.text)
    .join("\n");
}

// The one deliberate exception to "env only via config.ts": the child process loads
// config.ts itself, so it simply inherits this process's environment.
function definedEnvironment(): Record<string, string> {
  return Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
}
