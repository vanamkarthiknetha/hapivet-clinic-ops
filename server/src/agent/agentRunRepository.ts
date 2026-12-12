import { pool } from "../db/pool";

/** Which kind of tool the orchestrator used - shown as a badge in the UI. */
export type ToolSource = "scraper" | "api" | "mcp";

/** One entry in an agent run's trace. */
export type AgentStep =
  | { kind: "info" | "message"; text: string }
  | { kind: "tool_call"; tool: string; source: ToolSource; input: unknown }
  | { kind: "tool_result"; tool: string; output: string }
  | { kind: "tool_error"; tool: string; error: string };

export type AgentRun = {
  id: number;
  goal: string;
  status: "running" | "completed" | "failed";
  steps: AgentStep[];
  summary: string | null;
  created_at: string;
  finished_at: string | null;
};

export async function createAgentRun(goal: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>("INSERT INTO agent_runs (goal) VALUES ($1) RETURNING id", [goal]);
  return rows[0].id;
}

export async function appendAgentStep(runId: number, step: AgentStep): Promise<void> {
  await pool.query("UPDATE agent_runs SET steps = steps || $2::jsonb WHERE id = $1", [runId, JSON.stringify([step])]);
}

export async function finishAgentRun(runId: number, status: "completed" | "failed", summary: string): Promise<void> {
  await pool.query("UPDATE agent_runs SET status = $2, summary = $3, finished_at = now() WHERE id = $1", [runId, status, summary]);
}

export async function isAgentRunInProgress(): Promise<boolean> {
  const { rows } = await pool.query("SELECT 1 FROM agent_runs WHERE status = 'running' LIMIT 1");
  return rows.length > 0;
}

/** Runs live in the API process; if it stopped mid-run, those runs can never finish. */
export async function failInterruptedAgentRuns(): Promise<void> {
  await pool.query(
    "UPDATE agent_runs SET status = 'failed', summary = 'Interrupted by a server restart', finished_at = now() WHERE status = 'running'",
  );
}

export async function getAgentRun(runId: number): Promise<AgentRun | null> {
  const { rows } = await pool.query<AgentRun>("SELECT * FROM agent_runs WHERE id = $1", [runId]);
  return rows[0] ?? null;
}

export async function listAgentRuns(limit = 10): Promise<Omit<AgentRun, "steps">[]> {
  const { rows } = await pool.query<AgentRun>(
    "SELECT id, goal, status, summary, created_at, finished_at FROM agent_runs ORDER BY id DESC LIMIT $1",
    [limit],
  );
  return rows;
}
