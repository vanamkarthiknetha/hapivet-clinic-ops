import { useState } from "react";
import { api } from "../api";
import { usePagination } from "../hooks";
import type { Followup, Pet } from "../types";
import { Pagination } from "./Pagination";
import { TabHeader, Tabs } from "./Tabs";

type View = "waiting" | "reviewed";
type Props = { followups: Followup[]; pets: Pet[]; loadError: string | null; onSelectPet: (id: number) => void; onChange: () => void };

const PAGE_SIZE = 10;
const STATUS_LABELS = { pending: "Waiting", approved: "Approved", dismissed: "Dismissed" } as const;
const STATUS_TONES = { pending: "warn", approved: "ok", dismissed: "muted" } as const;

/** Human in the loop: the assistant only drafts messages; a vet approves or dismisses each one, once. */
export function MessagesTab({ followups, pets, loadError, onSelectPet, onChange }: Props) {
  const [view, setView] = useState<View>("waiting");
  const [deciding, setDeciding] = useState<number | null>(null);
  const [decideError, setDecideError] = useState<string | null>(null);
  const waiting = followups.filter((followup) => followup.status === "pending");
  const reviewed = followups.filter((followup) => followup.status !== "pending");
  const shown = view === "waiting" ? waiting : reviewed;
  const pages = usePagination(shown, PAGE_SIZE);
  const error = loadError ?? decideError;

  const decide = async (followup: Followup, decision: "approved" | "dismissed") => {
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
    <>
      <TabHeader
        info={`${waiting.length} waiting · ${reviewed.length} reviewed`}
        intro="Messages to owners drafted by the AI assistant. Nothing is sent until you approve it. AI can make mistakes: compare each reason with the patient record shown under it."
      />
      <Tabs
        small
        active={view}
        onChange={(next) => (setView(next), pages.setPage(1))}
        tabs={[
          { id: "waiting", label: "Waiting for review", count: waiting.length, attention: waiting.length > 0 },
          { id: "reviewed", label: "Reviewed", count: reviewed.length },
        ]}
      />
      {error && <p className="error">{error}</p>}

      {shown.length === 0 ? (
        <p className="empty">
          {view === "waiting"
            ? "All caught up. Your patients are checked automatically; when something new needs attention, the AI assistant drafts a message to the owner here for you to approve."
            : "No reviewed messages yet."}
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Patient</th>
              <th>Why, and the draft message</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pages.pageItems.map((followup) => (
              <tr key={followup.id}>
                <td className="muted nowrap">{new Date(followup.created_at).toLocaleDateString()}</td>
                <td>
                  <button className="link strong" onClick={() => onSelectPet(followup.pet_id)}>{followup.pet_name}</button>
                  <div className="muted">To: {followup.owner_name}</div>
                </td>
                <td>
                  <p>{followup.reason}</p>
                  <PatientRecord pet={pets.find((pet) => pet.id === followup.pet_id)} />
                  <blockquote>{followup.message}</blockquote>
                </td>
                <td>
                  <span className={`pill outline ${STATUS_TONES[followup.status]}`}>{STATUS_LABELS[followup.status]}</span>
                </td>
                <td className="actions">
                  {followup.status === "pending" && (
                    <>
                      <button disabled={deciding === followup.id} onClick={() => decide(followup, "approved")}>Approve</button>
                      <button disabled={deciding === followup.id} className="secondary" onClick={() => decide(followup, "dismissed")}>
                        Dismiss
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pagination {...pages} />
    </>
  );
}

/** The facts on file, shown under the AI's reason so a reviewer can spot a claim that doesn't match. */
function PatientRecord({ pet }: { pet: Pet | undefined }) {
  if (!pet) return null;
  return (
    <p className="record">
      On file: <strong>Food</strong> {pet.food_brand ?? "-"} · <strong>Medication</strong> {pet.medication ?? "-"}
    </p>
  );
}
