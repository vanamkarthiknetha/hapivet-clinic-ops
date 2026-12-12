import type { FastifyInstance } from "fastify";
import { publish } from "../events/eventBus";
import { IdSchema } from "../lib/validation";
import { PetInputSchema } from "./petSchema";
import { createPet, deletePet, getPet, listPets, updatePet } from "./petRepository";

// REST CRUD for pets. Validation errors (ZodError) become 400s in the global error handler.
export async function petRoutes(app: FastifyInstance) {
  app.get("/api/pets", async () => listPets());

  app.get<{ Params: { id: string } }>("/api/pets/:id", async (request, reply) => {
    const pet = await getPet(IdSchema.parse(request.params.id));
    return pet ?? reply.status(404).send({ error: "Pet not found" });
  });

  app.post("/api/pets", async (request, reply) => {
    const pet = await createPet(PetInputSchema.parse(request.body));
    await publish({ type: "pets.changed" });
    return reply.status(201).send(pet);
  });

  app.put<{ Params: { id: string } }>("/api/pets/:id", async (request, reply) => {
    const pet = await updatePet(IdSchema.parse(request.params.id), PetInputSchema.parse(request.body));
    if (!pet) return reply.status(404).send({ error: "Pet not found" });
    await publish({ type: "pets.changed" });
    return pet;
  });

  app.delete<{ Params: { id: string } }>("/api/pets/:id", async (request, reply) => {
    const deleted = await deletePet(IdSchema.parse(request.params.id));
    if (!deleted) return reply.status(404).send({ error: "Pet not found" });
    await publish({ type: "pets.changed" });
    return reply.status(204).send();
  });
}
