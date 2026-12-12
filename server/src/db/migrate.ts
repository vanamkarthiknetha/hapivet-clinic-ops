import { readFile } from "node:fs/promises";
import { createPet } from "../pets/petRepository";
import { demoPets } from "./demoPets";
import { pool } from "./pool";

/** Applies schema.sql (idempotent) and inserts demo pets into an empty database. */
export async function migrateAndSeed(): Promise<void> {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  await pool.query(schema);

  const { rows } = await pool.query<{ count: string }>("SELECT count(*) FROM pets");
  if (Number(rows[0].count) > 0) return;
  for (const pet of demoPets) await createPet(pet);
}
