import { useState } from "react";
import { api } from "../api";
import { safetyStatus } from "../presentation";
import type { Followup, Pet, PetInput } from "../types";
import { PetForm } from "./PetForm";

type Props = { pets: Pet[]; followups: Followup[]; threshold: number; loadError: string | null; onChange: () => void };

/** The patient list (CRUD), with each pet's medication-safety status in plain words. */
export function PatientsPanel({ pets, followups, threshold, loadError, onChange }: Props) {
  const [editing, setEditing] = useState<Pet | "new" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const error = loadError ?? deleteError;
  const awaitingReview = new Set(followups.filter((f) => f.status === "pending").map((f) => f.pet_id));

  // Reload after each write too: the live event is a bonus, not something correctness depends on.
  const save = async (input: PetInput) => {
    if (editing === "new") await api.createPet(input);
    else if (editing) await api.updatePet(editing.id, input);
    setEditing(null);
    onChange();
  };

  const remove = async (pet: Pet) => {
    if (!confirm(`Delete ${pet.name}? Their draft messages are deleted too.`)) return;
    await api.deletePet(pet.id).then(() => setDeleteError(null), (err: Error) => setDeleteError(err.message));
    onChange();
  };

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2>Patients</h2>
          <p className="muted">Hover a safety status to see what it means.</p>
        </div>
        <button onClick={() => setEditing("new")}>+ Add patient</button>
      </header>
      {error && <p className="error">{error}</p>}

      {editing && (
        <PetForm
          key={editing === "new" ? "new" : editing.id} // fresh form state per pet
          initial={editing === "new" ? undefined : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}

      <table>
        <thead>
          <tr>
            <th>Patient</th>
            <th>Owner</th>
            <th>Food</th>
            <th>Medication</th>
            <th>Safety status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {pets.map((pet) => {
            const status = safetyStatus(pet, threshold);
            return (
              <tr key={pet.id}>
                <td>
                  <strong>{pet.name}</strong>
                  <div className="muted">{[pet.species, pet.breed].filter(Boolean).join(" · ")}</div>
                </td>
                <td>
                  {pet.owner_name}
                  <div className="muted">{pet.owner_phone}</div>
                </td>
                <td>{pet.food_brand ?? <span className="muted">-</span>}</td>
                <td>{pet.medication ?? <span className="muted">-</span>}</td>
                <td title={status.explanation}>
                  <span className={`pill ${status.tone}`}>{status.label}</span>
                  {status.detail && <div className="muted">{status.detail}</div>}
                  {awaitingReview.has(pet.id) && <div className="muted">✉ Message to review</div>}
                </td>
                <td className="actions">
                  <button className="link" onClick={() => setEditing(pet)}>Edit</button>
                  <button className="link danger" onClick={() => remove(pet)}>Delete</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {pets.length === 0 && <p className="empty">No patients yet. Add one to start monitoring.</p>}
      <p className="muted legend">
        Safety status compares each medication with side effects reported to the FDA. Medications with{" "}
        {threshold.toLocaleString()} or more reports are flagged for review: a signal worth a look, not a diagnosis.
      </p>
    </section>
  );
}
