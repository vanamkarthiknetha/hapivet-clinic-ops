import { useState } from "react";
import { api } from "../api";
import { useClinicEvents, useLoader } from "../hooks";
import type { Pet, PetInput } from "../types";
import { PetForm } from "./PetForm";

/** Task 1 - CRUD. The table refreshes itself when pets change or the scan writes results. */
export function PetsPanel() {
  const { data: pets, error: loadError, reload } = useLoader(api.listPets, []);
  const [editing, setEditing] = useState<Pet | "new" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const error = loadError ?? deleteError;

  useClinicEvents((event) => {
    if (event.type === "pets.changed" || event.type === "scan.progress") void reload();
  });

  // Reload after each write too: the live event is a bonus, not something correctness depends on.
  const save = async (input: PetInput) => {
    if (editing === "new") await api.createPet(input);
    else if (editing) await api.updatePet(editing.id, input);
    setEditing(null);
    void reload();
  };

  const remove = async (pet: Pet) => {
    if (!confirm(`Delete ${pet.name}?`)) return;
    await api.deletePet(pet.id).then(() => setDeleteError(null), (err: Error) => setDeleteError(err.message));
    void reload();
  };

  return (
    <section className="card">
      <header className="card-header">
        <h2>Patients</h2>
        <button onClick={() => setEditing("new")}>+ Add pet</button>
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
            <th>Pet</th>
            <th>Owner</th>
            <th>Food</th>
            <th>Medication</th>
            <th title="openFDA adverse-event reports, filled in by the background scan">FDA reports</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {pets.map((pet) => (
            <tr key={pet.id}>
              <td>
                <strong>{pet.name}</strong>
                <div className="muted">{[pet.species, pet.breed].filter(Boolean).join(" · ")}</div>
              </td>
              <td>
                {pet.owner_name}
                <div className="muted">{pet.owner_phone}</div>
              </td>
              <td>{pet.food_brand ?? "-"}</td>
              <td>{pet.medication ?? "-"}</td>
              <td>
                {pet.last_scanned_at === null ? (
                  <span className="muted">not scanned</span>
                ) : (
                  pet.adverse_event_reports?.toLocaleString() ?? <span className="muted" title="Check the spelling of the active ingredient">no data</span>
                )}
              </td>
              <td className="actions">
                <button className="link" onClick={() => setEditing(pet)}>Edit</button>
                <button className="link danger" onClick={() => remove(pet)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
