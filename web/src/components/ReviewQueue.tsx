import { useState } from "react";
import { api } from "../api";
import type { Followup } from "../types";

type Decision = "approved" | "dismissed";
type Props = { followups: Followup[]; loadError: string | null; onChange: () => void };

/** Human in the loop: the assistant only drafts messages; a vet approves or dismisses each one, once. */
export function ReviewQueue({ followups, loadError, onChange }: Props) {
  const [deciding, setDeciding] = useState<number | null>(null);
  const [decideError, setDecideError] = useState<string | null>(null);
  const pending = followups.filter((followup) => followup.status === "pending");
  const reviewed = followups.filter((followup) => followup.status !== "pending");
  const error = loadError ?? decideError;

  const decide = async (followup: Followup, decision: Decision) => {
    setDeciding(followup.id);
    try {
      await api.decideFollowup(followup.id, decision);
      setDecideError(null);
    } catch (err) {
      setDecideError((err as Error).message);
    } finally {
      setDeciding(null);
      onChange(); // show the server's state either way
    }
  };

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2>Messages to review</h2>
          <p className="muted">Drafted by the AI assistant. Nothing is sent to an owner until you approve it.</p>
        </div>
        {pending.length > 0 && <span className="pill warn">{pending.length} waiting</span>}
      </header>
      {error && <p className="error">{error}</p>}

      {pending.length === 0 && (
        <p className="empty">Nothing to review. When the assistant finds a patient at risk, its draft message appears here.</p>
      )}
      <ul className="messages">
        {pending.map((followup) => (
          <li key={followup.id}>
            <p>
              <strong>To: {followup.owner_name}</strong> <span className="muted">(owner of {followup.pet_name})</span>
            </p>
            <p className="why">
              <strong>Why:</strong> {followup.reason}
            </p>
            <blockquote>{followup.message}</blockquote>
            <div className="form-actions">
              <button disabled={deciding === followup.id} onClick={() => decide(followup, "approved")}>Approve</button>
              <button disabled={deciding === followup.id} className="secondary" onClick={() => decide(followup, "dismissed")}>
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>

      {reviewed.length > 0 && (
        <details className="history">
          <summary>Previously reviewed ({reviewed.length})</summary>
          <ul>
            {reviewed.map((followup) => (
              <li key={followup.id}>
                <span className={`pill ${followup.status === "approved" ? "ok" : "muted"}`}>
                  {followup.status === "approved" ? "Approved" : "Dismissed"}
                </span>{" "}
                {followup.pet_name} ({followup.owner_name}) <span className="muted">- {followup.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
