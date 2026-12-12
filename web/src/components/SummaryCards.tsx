import { useNow } from "../hooks";
import { overview, plural, timeAgo, type Tone } from "../presentation";
import type { Followup, Pet, Settings } from "../types";

type Props = { pets: Pet[]; followups: Followup[]; settings: Settings };

/** The answer to "is anything wrong, and what do I need to do?" at a glance. */
export function SummaryCards({ pets, followups, settings }: Props) {
  const now = useNow(30_000);
  const { onMedication, needReview, lastCheckedAt } = overview(pets, settings.alertThreshold);
  const waiting = followups.filter((followup) => followup.status === "pending").length;

  return (
    <div className="summary-cards">
      <Stat label="Patients" value={pets.length} note={`${onMedication} on medication`} />
      <Stat
        label="Medication alerts"
        value={needReview.length}
        note={needReview.length > 0 ? needReview.map((pet) => pet.name).join(", ") : "All clear"}
        tone={needReview.length > 0 ? "warn" : "ok"}
      />
      <Stat
        label="Messages to review"
        value={waiting}
        note={waiting > 0 ? `${plural(waiting, "draft")} waiting for your approval` : "Nothing waiting"}
        tone={waiting > 0 ? "warn" : "ok"}
      />
      <Stat
        label="Last safety check"
        value={lastCheckedAt ? timeAgo(lastCheckedAt, now) : "Not yet"}
        note={`Runs automatically ${settings.scanSchedule}`}
      />
    </div>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string | number; note: string; tone?: Tone }) {
  return (
    <div className={`stat ${tone ?? ""}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </div>
  );
}
