import { useState, type FormEvent } from "react";
import type { PetInput, Species } from "../types";

const EMPTY_PET: PetInput = {
  name: "",
  species: "Dog",
  breed: null,
  owner_name: "",
  owner_phone: null,
  food_brand: null,
  medication: null,
};

const TEXT_FIELDS: { key: Exclude<keyof PetInput, "species">; label: string; required?: boolean }[] = [
  { key: "name", label: "Name", required: true },
  { key: "breed", label: "Breed" },
  { key: "owner_name", label: "Owner", required: true },
  { key: "owner_phone", label: "Owner phone" },
  { key: "food_brand", label: "Food brand (matched against recalls)" },
  { key: "medication", label: "Medication (active ingredient, e.g. carprofen)" },
];

type Props = { initial?: PetInput; onSave: (pet: PetInput) => Promise<void>; onCancel: () => void };

export function PetForm({ initial = EMPTY_PET, onSave, onCancel }: Props) {
  const [pet, setPet] = useState<PetInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(pet); // the server validates and trims; we show its message on failure
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="pet-form" onSubmit={submit}>
      <label>
        Species
        <select value={pet.species} onChange={(e) => setPet({ ...pet, species: e.target.value as Species })}>
          <option>Dog</option>
          <option>Cat</option>
          <option>Other</option>
        </select>
      </label>
      {TEXT_FIELDS.map(({ key, label, required }) => (
        <label key={key}>
          {label}
          <input required={required} value={pet[key] ?? ""} onChange={(e) => setPet({ ...pet, [key]: e.target.value })} />
        </label>
      ))}
      {error && <p className="error">{error}</p>}
      <div className="form-actions">
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
