import { z } from "zod";

const MAX_POSTGRES_INTEGER = 2_147_483_647;

/** A positive integer id from a URL parameter such as /api/pets/:id (within Postgres INTEGER range). */
export const IdSchema = z.coerce.number().int().positive().max(MAX_POSTGRES_INTEGER);

/** Trimmed text that Postgres can store (it rejects the NUL character). */
export const text = (max: number) =>
  z.string().trim().max(max).refine((value) => !value.includes("\0"), "Text contains an invalid character");
