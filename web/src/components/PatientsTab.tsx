import { useState } from "react";
import { api } from "../api";
import { usePagination } from "../hooks";
import { safetyStatus } from "../presentation";
import type { Followup, Pet, PetInput } from "../types";
import { Modal } from "./Modal";
import { Pagination } from "./Pagination";
import { PetForm } from "./PetForm";
import { TabHeader, Tabs } from "./Tabs";

type Filter = "all" | "review" | "medication";
const PAGE_SIZE = 10;

type Props = {
  pets: Pet[];
  followups: Followup[];
  threshold: number;
  selectedId: number | undefined;
  loadError: string | null;
  onSelectPet: (id: number) => void;
  onChange: () => void;
};

/** Patients (CRUD): search, filter and page through them; click a row to see the patient in the sidebar. */
export function PatientsTab({ pets, followups, threshold, selectedId, loadError, onSelectPet, onChange }: Props) {
  const [editing, setEditing] = useState<Pet | "new" | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const error = loadError ?? deleteError;

  const awaitingReview = new Set(followups.filter((f) => f.status === "pending").map((f) => f.pet_id));
  const needsReview = (pet: Pet) => safetyStatus(pet, threshold).tone === "warn";
  const matchesFilter = { all: () => true, review: needsReview, medication: (pet: Pet) => Boolean(pet.medication) }[filter];
  const query = search.trim().toLowerCase();
  const shown = pets.filter(
    (pet) =>
      matchesFilter(pet) &&
      [pet.name, pet.owner_name, pet.breed, pet.food_brand, pet.medication].some((value) => value?.toLowerCase().includes(query)),
  );
  const pages = usePagination(shown, PAGE_SIZE);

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
    <>
      <TabHeader
        action={<button onClick={() => setEditing("new")}>+ Add patient</button>}
        info={`${pets.length} patients · ${pets.filter(needsReview).length} need review`}
        intro="Every patient's medication is checked against side effects reported to the FDA. Hover a status to see what it means."
      />
      {error && <p className="error">{error}</p>}

      <div className="list-controls">
        <Tabs
          small
          active={filter}
          onChange={(next) => (setFilter(next), pages.setPage(1))}
          tabs={[
            { id: "all", label: "All", count: pets.length },
            { id: "review", label: "Needs review", count: pets.filter(needsReview).length, attention: true },
            { id: "medication", label: "On medication", count: pets.filter((pet) => pet.medication).length },
          ]}
        />
        <input
          type="search"
          className="search"
          placeholder="Search name, owner, breed, food or medication"
          value={search}
          onChange={(e) => (setSearch(e.target.value), pages.setPage(1))}
        />
      </div>

      <table className="data-table">
        <thead>
          <tr>
            <th>Patient</th>
            <th>Owner</th>
            <th>Food</th>
            <th>Medication</th>
            <th>Safety status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {pages.pageItems.map((pet) => {
            const status = safetyStatus(pet, threshold);
            return (
              <tr key={pet.id} className={`clickable ${pet.id === selectedId ? "selected" : ""}`} onClick={() => onSelectPet(pet.id)}>
                <td>
                  <strong>{pet.name}</strong>
                  <div className="muted">{[pet.species, pet.breed].filter(Boolean).join(" · ")}</div>
                </td>
                <td>{pet.owner_name}</td>
                <td>{pet.food_brand ?? <span className="muted">-</span>}</td>
                <td>{pet.medication ?? <span className="muted">-</span>}</td>
                <td title={status.explanation}>
                  <span className={`pill ${status.tone}`}>{status.label}</span>
                  {status.detail && <div className="muted">{status.detail}</div>}
                  {awaitingReview.has(pet.id) && <div className="muted">✉ Message to review</div>}
                </td>
                <td className="actions" onClick={(event) => event.stopPropagation()}>
                  <button className="link" onClick={() => setEditing(pet)}>✎ Edit</button>
                  <button className="link danger" onClick={() => remove(pet)}>Delete</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {shown.length === 0 && (
        <p className="empty">{pets.length === 0 ? "No patients yet. Add one to start monitoring." : "No patients match your search."}</p>
      )}
      <Pagination {...pages} />
      <p className="muted legend">
        Medications with {threshold.toLocaleString()} or more FDA side-effect reports are flagged for review: a signal worth a
        look, not a diagnosis.
      </p>

      {editing && (
        <Modal
          title={editing === "new" ? "Add patient" : `Edit ${editing.name}`}
          subtitle="Fields marked * are required."
          onClose={() => setEditing(null)}
        >
          <PetForm
            key={editing === "new" ? "new" : editing.id} // fresh form state per pet
            initial={editing === "new" ? undefined : editing}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}
