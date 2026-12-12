import { pool } from "../db/pool";

export type FollowupStatus = "pending" | "approved" | "dismissed";

export type Followup = {
  id: number;
  pet_id: number;
  pet_name: string;
  owner_name: string;
  reason: string;
  message: string;
  status: FollowupStatus;
  created_at: string;
};

export async function listFollowups(): Promise<Followup[]> {
  const { rows } = await pool.query<Followup>(
    `SELECT f.*, p.name AS pet_name, p.owner_name
       FROM followups f JOIN pets p ON p.id = f.pet_id
      ORDER BY f.created_at DESC`,
  );
  return rows;
}

export async function createFollowup(petId: number, reason: string, message: string): Promise<{ id: number }> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO followups (pet_id, reason, message) VALUES ($1, $2, $3) RETURNING id",
    [petId, reason, message],
  );
  return rows[0];
}

export async function setFollowupStatus(id: number, status: FollowupStatus): Promise<boolean> {
  const result = await pool.query("UPDATE followups SET status = $2 WHERE id = $1", [id, status]);
  return (result.rowCount ?? 0) > 0;
}
