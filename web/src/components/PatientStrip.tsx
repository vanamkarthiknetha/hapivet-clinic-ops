import { safetyStatus } from "../presentation";
import type { Pet } from "../types";

/** One-line summary of the selected patient at the top of the page, each value labelled, with its alert on the right. */
export function PatientStrip({ pet, threshold }: { pet: Pet; threshold: number }) {
  const status = safetyStatus(pet, threshold);
  const facts: [label: string, value: string | null][] = [
    ["Owner", pet.owner_name],
    ["Species", pet.species],
    ["Breed", pet.breed],
    ["Food", pet.food_brand],
    ["Medication", pet.medication],
  ];
  return (
    <div className="card patient-strip">
      <span className="patient-name">{pet.name}</span>
      {facts
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <span key={label} className="fact">
            <small>{label}</small>
            {value}
          </span>
        ))}
      <span className="spacer" />
      {status.tone === "warn" && (
        <span className="pill outline warn" title={status.explanation}>
          ⚠ Medication alert: {pet.medication}
        </span>
      )}
    </div>
  );
}
