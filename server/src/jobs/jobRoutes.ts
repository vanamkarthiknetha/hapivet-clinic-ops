import type { FastifyInstance } from "fastify";
import { enqueueScan } from "./scanQueue";

export async function jobRoutes(app: FastifyInstance) {
  // Puts a scan on the queue immediately instead of waiting for the cron.
  app.post("/api/jobs/scan", async (_request, reply) => {
    const jobId = await enqueueScan("manual");
    return reply.status(202).send({ jobId });
  });
}
