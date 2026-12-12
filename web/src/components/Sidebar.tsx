import { useNow } from "../hooks";
import { overview, plural, safetyStatus, speciesIcon, timeAgo } from "../presentation";
import type { Followup, Pet, Settings } from "../types";

type Props = {
  pets: Pet[];
  followups: Followup[];
  selected: Pet | undefined;
  settings: Settings;
  onSelectPet: (id: number) => void;
  onOpenMessages: () => void;
};

/** Left column: the selected patient, their owner, and how the clinic is doing overall. */
export function Sidebar({ pets, followups, selected, settings, onSelectPet, onOpenMessages }: Props) {
  const waiting = followups.filter((followup) => followup.status === "pending");
  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>Clinic Ops</strong>
        <span>Patient safety monitor</span>
      </div>
      {selected && (
        <>
          <PatientCard
            pet={selected}
            threshold={settings.alertThreshold}
            waiting={waiting.filter((followup) => followup.pet_id === selected.id).length}
            onOpenMessages={onOpenMessages}
          />
          <OwnerCard pet={selected} pets={pets} onSelectPet={onSelectPet} />
        </>
      )}
      <ClinicCard pets={pets} waiting={waiting.length} settings={settings} />
    </aside>
  );
}

function PatientCard({ pet, threshold, waiting, onOpenMessages }: { pet: Pet; threshold: number; waiting: number; onOpenMessages: () => void }) {
  const status = safetyStatus(pet, threshold);
  return (
    <section className="card side-card">
      <div className="identity">
        <span className={`avatar ${status.tone}`}>{speciesIcon(pet.species)}</span>
        <div>
          <h2 className="patient-name">{pet.name}</h2>
          <span className="muted">Patient #{pet.id}</span>
        </div>
      </div>
      <dl className="facts">
        <dt>Species</dt>
        <dd>{[pet.species, pet.breed].filter(Boolean).join(" · ")}</dd>
        <dt>Food</dt>
        <dd>{pet.food_brand ?? "-"}</dd>
        <dt>Medication</dt>
        <dd>{pet.medication ?? "-"}</dd>
      </dl>

      <h3>Alerts</h3>
      <div className={`alert-box ${status.tone}`}>
        <strong>{status.tone === "warn" ? "⚠ " : ""}{status.label}</strong>
        <span>{status.explanation}</span>
      </div>
      {waiting > 0 && (
        <button className="link" onClick={onOpenMessages}>
          ✉ {plural(waiting, "message")} about {pet.name} waiting for review →
        </button>
      )}
    </section>
  );
}

function OwnerCard({ pet, pets, onSelectPet }: { pet: Pet; pets: Pet[]; onSelectPet: (id: number) => void }) {
  const otherPets = pets.filter((other) => other.owner_name === pet.owner_name && other.id !== pet.id);
  return (
    <section className="card side-card">
      <h3>Owner</h3>
      <strong className="owner-name">{pet.owner_name}</strong>
      {pet.owner_phone && <p>📞 {pet.owner_phone}</p>}
      {otherPets.length > 0 && (
        <>
          <h3>Other pets</h3>
          <p>
            {otherPets.map((other) => (
              <button key={other.id} className="link" onClick={() => onSelectPet(other.id)}>
                {other.name}
              </button>
            ))}
          </p>
        </>
      )}
    </section>
  );
}

/** "Bear, Bella, Bruno +6 more": enough to recognise, short enough for the sidebar. */
const namesPreview = (pets: Pet[], shown = 3) =>
  pets.slice(0, shown).map((pet) => pet.name).join(", ") + (pets.length > shown ? ` +${pets.length - shown} more` : "");

function ClinicCard({ pets, waiting, settings }: { pets: Pet[]; waiting: number; settings: Settings }) {
  const now = useNow(30_000);
  const { onMedication, needReview, lastCheckedAt } = overview(pets, settings.alertThreshold);
  const rows: [string, string, boolean?][] = [
    ["Patients", String(pets.length)],
    ["On medication", String(onMedication)],
    ["Medication alerts", needReview.length > 0 ? namesPreview(needReview) : "None", needReview.length > 0],
    ["Messages to review", waiting > 0 ? `${waiting} waiting` : "None", waiting > 0],
    ["Last safety check", lastCheckedAt ? timeAgo(lastCheckedAt, now) : "Not yet"],
  ];
  return (
    <section className="card side-card">
      <h3>Clinic overview</h3>
      <dl className="facts">
        {rows.map(([label, value, attention]) => [
          <dt key={`${label}-dt`}>{label}</dt>,
          <dd key={`${label}-dd`} className={attention ? "attention" : ""}>{value}</dd>,
        ])}
      </dl>
      <p className="muted">Safety checks run automatically {settings.scanSchedule}.</p>
    </section>
  );
}
