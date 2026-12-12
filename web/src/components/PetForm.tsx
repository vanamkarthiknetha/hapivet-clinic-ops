import { useState, type FormEvent } from "react";
import { ApiError } from "../api";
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

type Field = {
  key: keyof PetInput;
  label: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  options?: Species[];
  type?: "tel";
  maxLength?: number;
};

// The form is grouped the way a receptionist thinks about a patient.
const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Patient",
    fields: [
      { key: "name", label: "Name", required: true, placeholder: "e.g. Bruno", maxLength: 80 },
      { key: "species", label: "Species", options: ["Dog", "Cat", "Other"] },
      { key: "breed", label: "Breed", placeholder: "e.g. Labrador Retriever", maxLength: 80 },
    ],
  },
  {
    title: "Owner",
    fields: [
      { key: "owner_name", label: "Owner name", required: true, placeholder: "e.g. Anita Sharma", maxLength: 120 },
      { key: "owner_phone", label: "Phone", placeholder: "e.g. +1 555 010 1234", hint: "7 to 15 digits.", type: "tel", maxLength: 30 },
    ],
  },
  {
    title: "Diet & medication",
    fields: [
      { key: "food_brand", label: "Food brand", placeholder: "e.g. Purina Pro Plan", maxLength: 120, hint: "Matched against FDA pet-food recalls." },
      { key: "medication", label: "Medication", placeholder: "e.g. carprofen", maxLength: 120, hint: "Active ingredient. Checked against FDA side-effect reports." },
    ],
  },
];

type Props = { initial?: PetInput; onSave: (pet: PetInput) => Promise<void>; onCancel: () => void };

export function PetForm({ initial = EMPTY_PET, onSave, onCancel }: Props) {
  const [pet, setPet] = useState<PetInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const set = (key: keyof PetInput, value: string) => {
    setPet((current) => ({ ...current, [key]: value }));
    setFieldErrors(({ [key]: _fixed, ...rest }) => rest); // editing a field clears its message
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave(pet); // the server owns the rules; its messages appear next to their fields
    } catch (err) {
      const byField = err instanceof ApiError ? err.fieldErrors : {};
      setFieldErrors(byField);
      setError(Object.keys(byField).length > 0 ? "Please fix the highlighted fields." : (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="pet-form" onSubmit={submit}>
      {SECTIONS.map((section) => (
        <fieldset key={section.title}>
          <legend>{section.title}</legend>
          <div className="fields">
            {section.fields.map(({ key, label, required, placeholder, hint, options, type, maxLength }) => (
              <label key={key} className={fieldErrors[key] ? "invalid" : ""}>
                <span>
                  {label}
                  {required && <span className="required"> *</span>}
                </span>
                {options ? (
                  <select value={pet[key] ?? ""} onChange={(e) => set(key, e.target.value)}>
                    {options.map((option) => <option key={option}>{option}</option>)}
                  </select>
                ) : (
                  <input
                    required={required}
                    type={type}
                    inputMode={type}
                    maxLength={maxLength}
                    placeholder={placeholder}
                    aria-invalid={Boolean(fieldErrors[key])}
                    value={pet[key] ?? ""}
                    onChange={(e) => set(key, e.target.value)}
                  />
                )}
                {fieldErrors[key] ? <small className="field-error">{fieldErrors[key]}</small> : hint && <small>{hint}</small>}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {error && <p className="error">{error}</p>}
      <footer className="modal-footer">
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" disabled={saving}>{saving ? "Saving..." : "Save patient"}</button>
      </footer>
    </form>
  );
}
