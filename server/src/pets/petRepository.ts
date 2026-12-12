// All SQL for the pets table lives here. Routes, the worker and the MCP server
// call these functions instead of writing their own queries.
import { pool } from "../db/pool";
import type { Pet, PetInput } from "./petSchema";

export async function listPets(): Promise<Pet[]> {
  const { rows } = await pool.query<Pet>("SELECT * FROM pets ORDER BY name");
  return rows;
}

export async function getPet(id: number): Promise<Pet | null> {
  const { rows } = await pool.query<Pet>("SELECT * FROM pets WHERE id = $1", [id]);
  return rows[0] ?? null;
}

export async function createPet(input: PetInput): Promise<Pet> {
  const { rows } = await pool.query<Pet>(
    `INSERT INTO pets (name, species, breed, owner_name, owner_phone, food_brand, medication)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [input.name, input.species, input.breed, input.owner_name, input.owner_phone, input.food_brand, input.medication],
  );
  return rows[0];
}

export async function updatePet(id: number, input: PetInput): Promise<Pet | null> {
  const { rows } = await pool.query<Pet>(
    `UPDATE pets
        SET name = $2, species = $3, breed = $4, owner_name = $5, owner_phone = $6,
            food_brand = $7, medication = $8, updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, input.name, input.species, input.breed, input.owner_name, input.owner_phone, input.food_brand, input.medication],
  );
  return rows[0] ?? null;
}

export async function deletePet(id: number): Promise<boolean> {
  const result = await pool.query("DELETE FROM pets WHERE id = $1", [id]);
  return (result.rowCount ?? 0) > 0;
}

export type PetFilters = { food_brand?: string; medication?: string; species?: string };

/** Case-insensitive partial match on any combination of filters (used by the agent via MCP). */
export async function findPets(filters: PetFilters): Promise<Pet[]> {
  const { rows } = await pool.query<Pet>(
    `SELECT * FROM pets
      WHERE ($1::text IS NULL OR food_brand ILIKE '%' || $1 || '%')
        AND ($2::text IS NULL OR medication ILIKE '%' || $2 || '%')
        AND ($3::text IS NULL OR species = $3)
      ORDER BY name`,
    [filters.food_brand ?? null, filters.medication ?? null, filters.species ?? null],
  );
  return rows;
}

/** Stores the result of the background safety scan for one pet. */
export async function recordScanResult(id: number, adverseEventReports: number): Promise<void> {
  await pool.query(
    "UPDATE pets SET adverse_event_reports = $2, last_scanned_at = now() WHERE id = $1",
    [id, adverseEventReports],
  );
}
