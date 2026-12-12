// Entry point #1: the HTTP API (REST + SSE). The background worker is a separate process (worker.ts).
import Fastify from "fastify";
import { ZodError } from "zod";
import { agentRoutes } from "./agent/agentRoutes";
import { failInterruptedAgentRuns } from "./agent/agentRunRepository";
import { investigateScanAlerts } from "./agent/scanAlertSubscriber";
import { config } from "./config";
import { migrateAndSeed } from "./db/migrate";
import { eventRoutes } from "./events/eventRoutes";
import { followupRoutes } from "./followups/followupRoutes";
import { jobRoutes } from "./jobs/jobRoutes";
import { petRoutes } from "./pets/petRoutes";
import { settingsRoutes } from "./settings/settingsRoutes";

// forceCloseConnections: open SSE streams would otherwise block shutdown/restarts.
const app = Fastify({ logger: true, forceCloseConnections: true });

app.setErrorHandler((error, request, reply) => {
  if (error instanceof ZodError) return reply.status(400).send({ error: "Invalid input", issues: error.issues });
  request.log.error(error);
  const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
  return reply.status(statusCode).send({ error: statusCode < 500 ? (error as Error).message : "Internal server error" });
});

app.get("/api/health", async () => ({ ok: true }));
await app.register(petRoutes);
await app.register(followupRoutes);
await app.register(jobRoutes);
await app.register(agentRoutes);
await app.register(settingsRoutes);
await app.register(eventRoutes);

if (config.AUTO_AGENT_ON_ALERT) {
  const stopInvestigating = investigateScanAlerts();
  app.addHook("onClose", stopInvestigating);
}

await migrateAndSeed();
await failInterruptedAgentRuns(); // runs that were in flight when the API last stopped
await app.listen({ port: config.PORT, host: "0.0.0.0" });

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void app.close().then(() => process.exit(0)));
}
