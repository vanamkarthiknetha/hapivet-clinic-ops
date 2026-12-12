import { useState } from "react";
import { api } from "../api";
import { useClinicEvents, useLoader } from "../hooks";
import type { Followup } from "../types";

/** Human in the loop: the agent only drafts follow-ups; a vet approves or dismisses them. */
export function FollowupsPanel() {
  const { data: followups, error: loadError, reload } = useLoader(api.listFollowups, []);
  const [decideError, setDecideError] = useState<string | null>(null);
  const error = loadError ?? decideError;

  useClinicEvents((event) => {
    const draftedOne = event.type === "agent.step" && event.step.kind === "tool_result" && event.step.tool === "create_followup_draft";
    if (draftedOne || event.type === "agent.finished") void reload();
  });

  const decide = (followup: Followup, status: Followup["status"]) =>
    api.setFollowupStatus(followup.id, status).then(
      () => (setDecideError(null), reload()),
      (err: Error) => setDecideError(err.message),
    );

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
                <button onClick={() => decide(followup, "approved")}>Approve</button>
                <button className="secondary" onClick={() => decide(followup, "dismissed")}>Dismiss</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
