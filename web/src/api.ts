import type { AgentRun, Followup, Pet, PetInput, Settings } from "./types";

type Issue = { path: (string | number)[]; message: string };

/** A failed request, with its HTTP status. `fieldErrors` maps a field name to the server's first validation message for it. */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** fetch wrapper: JSON in/out, and readable errors (per field for validation failures). */
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const issues: Issue[] = body.issues ?? [];
    const fieldErrors: Record<string, string> = {};
    for (const issue of issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    throw new ApiError(issues[0]?.message ?? body.error ?? `Request failed (HTTP ${response.status})`, response.status, fieldErrors);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const api = {
  settings: () => request<Settings>("/settings"),

  listPets: () => request<Pet[]>("/pets"),
  createPet: (pet: PetInput) => request<Pet>("/pets", send("POST", pet)),
  updatePet: (id: number, pet: PetInput) => request<Pet>(`/pets/${id}`, send("PUT", pet)),
  deletePet: (id: number) => request<void>(`/pets/${id}`, send("DELETE")),

  listFollowups: () => request<Followup[]>("/followups"),
  decideFollowup: (id: number, status: "approved" | "dismissed") => request(`/followups/${id}`, send("PATCH", { status })),

  runScanNow: () => request<{ jobId: string }>("/jobs/scan", send("POST")),

  defaultGoal: () => request<{ goal: string }>("/agent/default-goal"),
  startAgentRun: (goal: string) => request<{ runId: number }>("/agent/runs", send("POST", { goal })),
  listAgentRuns: () => request<Omit<AgentRun, "steps">[]>("/agent/runs"),
  getAgentRun: (id: number) => request<AgentRun>(`/agent/runs/${id}`),
};
