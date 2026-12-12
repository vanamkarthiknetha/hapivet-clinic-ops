import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { IdSchema } from "../lib/validation";
import { decideFollowup, listFollowups } from "./followupRepository";

const DecisionBody = z.object({ status: z.enum(["approved", "dismissed"]) });

// Follow-ups are drafted by the agent; the vet approves or dismisses each one, once.
export async function followupRoutes(app: FastifyInstance) {
  app.get("/api/followups", async () => listFollowups());

  app.patch<{ Params: { id: string } }>("/api/followups/:id", async (request, reply) => {
    const id = IdSchema.parse(request.params.id);
    const { status } = DecisionBody.parse(request.body);

    const result = await decideFollowup(id, status);
    if (result === "not_found") return reply.status(404).send({ error: "Follow-up not found" });
    if (result === "already_decided") return reply.status(409).send({ error: "This follow-up was already decided" });
    return { id, status };
  });
}
