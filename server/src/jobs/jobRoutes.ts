import type { FastifyInstance } from "fastify";
import { enqueueScan } from "./scanQueue";

export async function jobRoutes(app: FastifyInstance) {
  // Puts a scan on the queue immediately instead of waiting for the cron.
  app.post("/api/jobs/scan", async (_request, reply) => {
    const jobId = await enqueueScan("manual");
    if (jobId === null) return reply.status(409).send({ error: "A scan is already queued or running" });
    return reply.status(202).send({ jobId });
  });
}
