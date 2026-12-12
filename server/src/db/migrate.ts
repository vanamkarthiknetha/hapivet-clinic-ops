import { readFile } from "node:fs/promises";
import { pool } from "./pool";

/** Applies schema.sql (idempotent) and inserts demo pets into an empty database. */
export async function migrateAndSeed(): Promise<void> {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  await pool.query(schema);

  const { rows } = await pool.query<{ count: string }>("SELECT count(*) FROM pets");
  if (Number(rows[0].count) > 0) return;

  // Demo patients. 'OC Raw' matches a real FDA pet-food recall (Nov 2026),
  // so the agent has something genuine to find.
  const demoPets = [
    ["Bruno", "Dog", "Labrador Retriever", "Anita Sharma", "+1 555 0101", "Purina Pro Plan", "carprofen"],
    ["Misty", "Cat", "Siamese", "Rahul Verma", "+1 555 0102", "Royal Canin", "meloxicam"],
    ["Rocky", "Dog", "German Shepherd", "Priya Nair", "+1 555 0103", "OC Raw", "oclacitinib"],
    ["Luna", "Cat", "Persian", "James Carter", "+1 555 0104", "Hill's Science Diet", "gabapentin"],
    ["Max", "Dog", "Beagle", "Sofia Garcia", "+1 555 0105", "OC Raw", "fluralaner"],
    ["Coco", "Dog", "Poodle", "Wei Chen", "+1 555 0106", "Blue Buffalo", null],
  ];
  for (const pet of demoPets) {
    await pool.query(
      `INSERT INTO pets (name, species, breed, owner_name, owner_phone, food_brand, medication)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      pet,
    );
  }
}
