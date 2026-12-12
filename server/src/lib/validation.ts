import { z } from "zod";

/** A positive integer id from a URL parameter such as /api/pets/:id. */
export const IdSchema = z.coerce.number().int().positive();
