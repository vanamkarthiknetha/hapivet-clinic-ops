import { useState } from "react";
import { api } from "../api";
import { useClinicEvents, useLoader } from "../hooks";
import type { Followup } from "../types";

type Decision = "approved" | "dismissed";

/** Human in the loop: the agent only drafts follow-ups; a vet approves or dismisses each one, once. */
export function FollowupsPanel() {
  const { data: followups, error: loadError, reload } = useLoader(api.listFollowups, []);
  const [decideError, setDecideError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<number | null>(null);
  const error = loadError ?? decideError;

  useClinicEvents((event) => {
    const draftedOne = event.type === "agent.step" && event.step.kind === "tool_result" && event.step.tool === "create_followup_draft";
    // pets.changed: a deleted pet takes its drafts with it, and renames must show here too.
    if (draftedOne || event.type === "agent.finished" || event.type === "pets.changed") void reload();
  });

  const decide = async (followup: Followup, decision: Decision) => {
    setDeciding(followup.id);
    try {
      await api.decideFollowup(followup.id, decision);
      setDecideError(null);
    } catch (err) {
      setDecideError((err as Error).message);
    } finally {
      setDeciding(null);
      void reload(); // show the server's state either way
    }
  };

  return (
    <section className="card">
      <header className="card-header">
        <h2>Follow-ups for vet review</h2>
      </header>
      {error && <p className="error">{error}</p>}
      {followups.length === 0 && <p className="muted">No drafts yet. Run the agent to create some.</p>}
      <ul className="followups">
        {followups.map((followup) => (
          <li key={followup.id} className={followup.status}>
            <div className="card-header">
              <strong>
                {followup.pet_name} <span className="muted">({followup.owner_name})</span>
              </strong>
              <span className={`status ${followup.status}`}>{followup.status}</span>
            </div>
            <p className="muted">{followup.reason}</p>
            <blockquote>{followup.message}</blockquote>
            {followup.status === "pending" && (
              <div className="form-actions">
                <button disabled={deciding === followup.id} onClick={() => decide(followup, "approved")}>Approve</button>
                <button disabled={deciding === followup.id} className="secondary" onClick={() => decide(followup, "dismissed")}>
                  Dismiss
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
