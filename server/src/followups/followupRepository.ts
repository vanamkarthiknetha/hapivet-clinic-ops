import { pool } from "../db/pool";

export type FollowupStatus = "pending" | "approved" | "dismissed";
export type FollowupDecision = Exclude<FollowupStatus, "pending">;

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

/**
 * Creates a pending draft. A pet can have only one pending draft (unique index), so a
 * repeated request returns the existing draft with created: false instead of duplicating it.
 */
export async function createFollowup(petId: number, reason: string, message: string): Promise<{ id: number; created: boolean }> {
  const inserted = await pool.query<{ id: number }>(
    "INSERT INTO followups (pet_id, reason, message) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id",
    [petId, reason, message],
  );
  if (inserted.rows[0]) return { id: inserted.rows[0].id, created: true };

  const existing = await pool.query<{ id: number }>("SELECT id FROM followups WHERE pet_id = $1 AND status = 'pending'", [petId]);
  return { id: existing.rows[0].id, created: false };
}

/** A vet decides once: only pending drafts can be approved or dismissed. */
export async function decideFollowup(id: number, decision: FollowupDecision): Promise<"updated" | "not_found" | "already_decided"> {
  const updated = await pool.query("UPDATE followups SET status = $2 WHERE id = $1 AND status = 'pending'", [id, decision]);
  if (updated.rowCount) return "updated";

  const { rows } = await pool.query("SELECT 1 FROM followups WHERE id = $1", [id]);
  return rows.length ? "already_decided" : "not_found";
}
