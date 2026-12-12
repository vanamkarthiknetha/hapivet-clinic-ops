import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { IdSchema } from "../lib/validation";
import { getAgentRun, listAgentRuns } from "./agentRunRepository";
import { DEFAULT_GOAL, startAgentRun } from "./orchestrator";

const StartRunBody = z.object({ goal: z.string().trim().min(5).max(2000).optional() }).optional();

export async function agentRoutes(app: FastifyInstance) {
  app.get("/api/agent/default-goal", async () => ({ goal: DEFAULT_GOAL }));

  app.get("/api/agent/runs", async () => listAgentRuns());

  app.get<{ Params: { id: string } }>("/api/agent/runs/:id", async (request, reply) => {
    const run = await getAgentRun(IdSchema.parse(request.params.id));
    return run ?? reply.status(404).send({ error: "Run not found" });
  });

  // Starts a run and returns immediately; the trace streams over /api/events.
  app.post("/api/agent/runs", async (request, reply) => {
    const runId = await startAgentRun(StartRunBody.parse(request.body)?.goal);
    return reply.status(202).send({ runId });
  });
}
