---
name: add-agent-tool
description: Give the Clinic Ops agent a new capability - a local tool (web scraper, external REST API) or an MCP tool over clinic data. Use for requests like "let the agent look up X", "add a tool", "connect the agent to Y".
---

# Add a tool to the agent

First decide where the tool belongs:
- **Clinic data** (read or write our database) goes in the **MCP server**: `server/src/mcp/clinicMcpServer.ts`.
  Every MCP client gets it automatically, including the orchestrator and Claude Code (via `.mcp.json`).
- **Outside world** (website, third-party API) is a **local tool**: `server/src/agent/tools/<name>Tool.ts`.

## Local tool
1. Put the I/O code in `server/src/integrations/<service>.ts` (plain functions, no agent code), so the worker can reuse it.
2. Create the tool with `defineTool` (see `recallScraperTool.ts`):
   ```ts
   export const myTool = defineTool({
     name: "snake_case_name",
     description: "What it returns and when to use it - Claude picks tools by this text.",
     source: "api", // or "scraper"; add a new ToolSource in agentRunRepository.ts (and web types + a CSS badge) only if neither fits
     input: z.object({ query: z.string().describe("...") }),
     run: ({ query }) => fetchSomething(query), // the return value is JSON-stringified for Claude
   });
   ```
3. Add it to the `tools` array in `executeRun` in `server/src/agent/orchestrator.ts`, and mention it in `SYSTEM_PROMPT`.

## MCP tool
`server.registerTool(name, { description, inputSchema: { field: z.string().describe(...) } }, handler)`.
Return `asJson(data)` or `asError(message)`. Never write to stdout in this file.

## Rules
- Validate inputs (zod) and throw readable errors; the orchestrator reports them to Claude as `is_error` results.
- Tools that write data must stay human-in-the-loop: create drafts or pending records, never final actions.
- Unit-test any pure parsing logic offline (see `server/test/fdaRecallsScraper.test.ts`).
