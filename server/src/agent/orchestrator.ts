// The orchestrator: a plain tool-use loop around an LLM (Gemini, OpenAI or Claude).
//   1. send the goal + tool definitions to the model
//   2. if the model asks for tools, run them and send the results back
//   3. repeat until the model answers without asking for a tool (that answer is the summary)
// Every step is saved to agent_runs and published as an event, so the UI shows the trace live.
import { publish } from "../events/eventBus";
import { errorMessage } from "../lib/errors";
import { appendAgentStep, createAgentRun, finishAgentRun, type AgentStep } from "./agentRunRepository";
import { activeProvider, createLlmSession } from "./llm/createLlmSession";
import type { ToolCall, ToolResult } from "./llm/llmSession";
import { adverseEventsApiTool } from "./tools/adverseEventsApiTool";
import type { AgentTool } from "./tools/agentTool";
import { connectClinicMcp, type ClinicMcpConnection } from "./tools/clinicMcpTools";
import { recallScraperTool } from "./tools/recallScraperTool";

type RecordStep = (step: AgentStep) => Promise<void>;

const MAX_TURNS = 12; // hard stop so a confused run can't loop (and spend) forever
const MAX_TRACE_OUTPUT = 1500; // tool output stored in the trace is truncated; the model gets it in full

export const DEFAULT_GOAL =
  "Check the latest FDA animal & veterinary recalls and openFDA adverse-event data against our current patients. Draft a follow-up for every pet that may be affected.";

const SYSTEM_PROMPT = `You are the operations assistant of a small veterinary clinic. You protect patients by spotting product recalls and medication safety signals that affect them, and you prepare follow-ups for the vet.

Tools:
- scrape_fda_recalls: the latest FDA animal & veterinary recalls, scraped from fda.gov.
- openfda_adverse_events: adverse-event report counts and top reactions for a drug's active ingredient.
- Clinic tools (served over MCP): look up patients and draft follow-ups.

Rules:
- Draft a follow-up only when a patient is plausibly affected - they eat a recalled food brand, or take a medication with notable adverse-event signals. Put the evidence in the reason.
- Every fact about a patient must come from their own record in a clinic tool result. Before drafting, check that patient's food brand and medication in the data; never carry a fact over from another patient. A food recall applies only to pets whose recorded food brand matches the recalled brand.
- Follow-ups are drafts that a vet reviews. Never diagnose, never suggest doses, and never tell an owner to stop a medication; suggest a call or a check-up instead.
- Write follow-up messages to the owner: short, calm and clear.
- Finish with a brief summary for clinic staff: what you checked, which pets are affected and why, and which follow-ups you drafted. Use plain sentences and simple "- " bullet points, no headings or other markdown.`;

/**
 * Creates a run and starts it in the background; progress arrives as agent.* events.
 * Returns null when another run is already in progress (only one runs at a time).
 */
export async function startAgentRun(goal: string = DEFAULT_GOAL): Promise<number | null> {
  const runId = await createAgentRun(goal);
  if (runId === null) return null;
  await publish({ type: "agent.started", runId, goal });
  executeRun(runId, goal).catch((error) => console.error(`Agent run ${runId} crashed:`, error));
  return runId;
}

async function executeRun(runId: number, goal: string): Promise<void> {
  const recordStep: RecordStep = async (step) => {
    await appendAgentStep(runId, step);
    await publish({ type: "agent.step", runId, step });
  };
  const finish = async (status: "completed" | "failed", summary: string) => {
    await finishAgentRun(runId, status, summary);
    await publish({ type: "agent.finished", runId, status, summary });
  };

  let mcp: ClinicMcpConnection | undefined;
  try {
    const provider = activeProvider();
    if (!provider) throw new Error("No LLM API key set - add GEMINI_API_KEY, OPENAI_API_KEY or ANTHROPIC_API_KEY to .env and restart.");

    mcp = await connectClinicMcp();
    const tools = [recallScraperTool, adverseEventsApiTool, ...mcp.tools];
    await recordStep({
      kind: "info",
      text: `Model: ${provider.name}/${provider.model}. Tools: ${tools.map((t) => `${t.definition.name} (${t.source})`).join(", ")}`,
    });

    await finish("completed", await runToolLoop(goal, tools, recordStep));
  } catch (error) {
    await finish("failed", errorMessage(error)).catch(console.error);
  } finally {
    await mcp?.close().catch(console.error);
  }
}

async function runToolLoop(goal: string, tools: AgentTool[], recordStep: RecordStep): Promise<string> {
  const session = createLlmSession({ system: SYSTEM_PROMPT, goal, tools: tools.map((tool) => tool.definition) });

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const { text, toolCalls } = await session.next();
    if (text) await recordStep({ kind: "message", text });
    if (toolCalls.length === 0) return text || "Finished without a summary.";

    const results: ToolResult[] = [];
    for (const call of toolCalls) results.push(await callTool(call, tools, recordStep));
    session.addToolResults(results);
  }
  throw new Error(`Stopped after ${MAX_TURNS} turns without finishing.`);
}

async function callTool(call: ToolCall, tools: AgentTool[], recordStep: RecordStep): Promise<ToolResult> {
  const tool = tools.find((t) => t.definition.name === call.name);
  if (!tool) return { id: call.id, output: `Unknown tool: ${call.name}`, isError: true };

  await recordStep({ kind: "tool_call", tool: call.name, source: tool.source, input: call.input });
  try {
    const output = await tool.run(call.input);
    await recordStep({ kind: "tool_result", tool: call.name, output: output.slice(0, MAX_TRACE_OUTPUT) });
    return { id: call.id, output, isError: false };
  } catch (error) {
    // A failing tool is reported back to the model, which can retry or work around it.
    await recordStep({ kind: "tool_error", tool: call.name, error: errorMessage(error) });
    return { id: call.id, output: errorMessage(error), isError: true };
  }
}
