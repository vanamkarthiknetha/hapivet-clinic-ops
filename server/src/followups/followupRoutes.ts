import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { IdSchema } from "../lib/validation";
import { listFollowups, setFollowupStatus } from "./followupRepository";

const StatusBody = z.object({ status: z.enum(["pending", "approved", "dismissed"]) });

// Follow-ups are drafted by the agent; the vet approves or dismisses them here.
export async function followupRoutes(app: FastifyInstance) {
  app.get("/api/followups", async () => listFollowups());

  app.patch<{ Params: { id: string } }>("/api/followups/:id", async (request, reply) => {
    const id = IdSchema.parse(request.params.id);
    const { status } = StatusBody.parse(request.body);
    const updated = await setFollowupStatus(id, status);
    return updated ? { id, status } : reply.status(404).send({ error: "Follow-up not found" });
  });
}
