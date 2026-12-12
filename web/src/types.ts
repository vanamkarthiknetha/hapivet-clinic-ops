// API shapes. These mirror the server types (server/src/pets/petSchema.ts,
// server/src/agent/agentRunRepository.ts, server/src/events/eventBus.ts) - keep them in sync.

export type Species = "Dog" | "Cat" | "Other";

export type PetInput = {
  name: string;
  species: Species;
  breed: string | null;
  owner_name: string;
  owner_phone: string | null;
  food_brand: string | null;
  medication: string | null;
};

export type Pet = PetInput & {
  id: number;
  adverse_event_reports: number | null;
  last_scanned_at: string | null;
};

export type Followup = {
  id: number;
  pet_id: number;
  pet_name: string;
  owner_name: string;
  reason: string;
  message: string;
  status: "pending" | "approved" | "dismissed";
  created_at: string;
};

/** What the server tells the UI so it can explain itself (GET /api/settings). */
export type Settings = { alertThreshold: number; scanSchedule: string; autoInvestigate: boolean };

export type AgentStep =
  | { kind: "info" | "message"; text: string }
  | { kind: "tool_call"; tool: string; source: "scraper" | "api" | "mcp"; input: unknown }
  | { kind: "tool_result"; tool: string; output: string }
  | { kind: "tool_error"; tool: string; error: string };

export type AgentRun = {
  id: number;
  goal: string;
  status: "running" | "completed" | "failed";
  steps: AgentStep[];
  summary: string | null;
};

export type ClinicEvent = { at: string } & (
  | { type: "pets.changed" }
  | { type: "scan.started"; jobId: string; trigger: string; total: number }
  | { type: "scan.progress"; jobId: string; done: number; total: number; petId: number; petName: string; medication: string; reports: number | null; error?: string }
  | { type: "scan.alert"; jobId: string; petId: number; petName: string; medication: string; reports: number }
  | { type: "scan.completed"; jobId: string; scanned: number; alerts: number; newAlerts: string[] }
  | { type: "scan.failed"; jobId: string; error: string }
  | { type: "agent.started"; runId: number; goal: string }
  | { type: "agent.step"; runId: number; step: AgentStep }
  | { type: "agent.finished"; runId: number; status: "completed" | "failed"; summary: string }
);
