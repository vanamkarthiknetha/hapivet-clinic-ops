// Turns raw data into words a clinic user understands. All user-facing wording lives here,
// so components stay about layout and the language stays consistent across the dashboard.
import type { AgentStep, ClinicEvent, Pet } from "./types";

export type Tone = "ok" | "warn" | "error" | "muted";
export type Line = { text: string; tone?: Tone };

// ---- Patients ----

export type SafetyStatus = { tone: Tone; label: string; detail?: string; explanation: string };

/** A pet's medication-safety status, from the background check's latest result. */
export function safetyStatus(pet: Pet, threshold: number): SafetyStatus {
  if (!pet.medication) return { tone: "muted", label: "No medication", explanation: "Nothing to check: no medication on file." };
  if (pet.last_scanned_at === null) {
    return { tone: "muted", label: "Not checked yet", explanation: "This medication will be checked in the next safety check." };
  }
  const reports = pet.adverse_event_reports;
  if (reports === null) {
    return {
      tone: "muted",
      label: "No FDA data",
      explanation: `The FDA has no side-effect reports for "${pet.medication}". Check the spelling of the active ingredient.`,
    };
  }
  const detail = `${reports.toLocaleString()} FDA side-effect reports`;
  if (reports >= threshold) {
    return {
      tone: "warn",
      label: "Review medication",
      detail,
      explanation: `${pet.medication} has at least ${threshold.toLocaleString()} reported side effects (your alert level). This is a signal to review, not a diagnosis.`,
    };
  }
  return { tone: "ok", label: "No alert", detail, explanation: `Below your alert level of ${threshold.toLocaleString()} reports.` };
}

/** Clinic-wide numbers shown in the summary cards and the safety-check panel. */
export function overview(pets: Pet[], threshold: number) {
  const onMedication = pets.filter((pet) => pet.medication);
  return {
    onMedication: onMedication.length,
    needReview: pets.filter((pet) => safetyStatus(pet, threshold).tone === "warn"),
    lastCheckedAt: onMedication.reduce<string | null>(
      (latest, pet) => (pet.last_scanned_at && (!latest || pet.last_scanned_at > latest) ? pet.last_scanned_at : latest),
      null,
    ),
  };
}

// ---- Background safety check (scan events) ----

export type ScanEvent = Extract<ClinicEvent, { type: `scan.${string}` }>;

/** One activity-feed line per scan event; null when another line already says it. */
export function describeScanEvent(event: ScanEvent, threshold: number): Line | null {
  switch (event.type) {
    case "scan.started":
      return {
        text: `${event.trigger === "manual" ? "You started a safety check" : "Scheduled safety check started"}: ${plural(event.total, "patient")} on medication`,
      };
    case "scan.progress":
      if (event.error) return { text: `${event.petName}: couldn't reach the FDA (${event.error})`, tone: "error" };
      if (event.reports === null) return { text: `${event.petName} (${event.medication}): no FDA reports found - check the spelling`, tone: "muted" };
      if (event.reports >= threshold) return null; // the alert line below says it
      return { text: `${event.petName} (${event.medication}): ${event.reports.toLocaleString()} reports - below alert level`, tone: "ok" };
    case "scan.alert":
      return {
        text: `${event.petName} (${event.medication}): ${event.reports.toLocaleString()} side-effect reports - above your alert level, review recommended`,
        tone: "warn",
      };
    case "scan.completed":
      return event.alerts > 0
        ? {
            text: `Done: ${plural(event.scanned, "patient")} checked, ${event.alerts} need${event.alerts === 1 ? "s" : ""} attention${
              event.newAlerts.length > 0 ? ` (new: ${event.newAlerts.join(", ")})` : ""
            }`,
            tone: "warn",
          }
        : { text: `Done: ${plural(event.scanned, "patient")} checked, all clear`, tone: "ok" };
    case "scan.failed":
      return { text: `The safety check failed: ${event.error}`, tone: "error" };
  }
}

// ---- AI assistant (agent steps) ----

type ToolInput = Record<string, unknown>;
type PetNameLookup = (id: number) => string | undefined;

const TOOL_ACTIONS: Record<string, (input: ToolInput, petName: PetNameLookup) => string> = {
  scrape_fda_recalls: () => "Reading the latest pet food and medicine recalls on fda.gov",
  list_pets: () => "Looking through your patient list",
  find_pets: (input) => `Finding patients ${describeFilters(input)}`,
  openfda_adverse_events: (input) =>
    `Checking FDA side-effect reports for ${input.active_ingredient}${input.species ? ` in ${String(input.species).toLowerCase()}s` : ""}`,
  create_followup_draft: (input, petName) => `Drafting a message to ${petName(Number(input.pet_id)) ?? "a pet"}'s owner for your review`,
};

function describeFilters({ food_brand, medication, species }: ToolInput): string {
  const filters = [
    food_brand && `who eat ${food_brand}`,
    medication && `on ${medication}`,
    species && `who are ${String(species).toLowerCase()}s`,
  ].filter(Boolean);
  return filters.length > 0 ? filters.join(" and ") : "that match";
}

/** What the assistant is doing, in plain words; null for steps only the technical view shows. */
export function describeStep(step: AgentStep, petName: PetNameLookup): Line | null {
  if (step.kind === "tool_call") {
    const action = TOOL_ACTIONS[step.tool];
    return { text: action ? action((step.input ?? {}) as ToolInput, petName) : `Using ${step.tool}` };
  }
  if (step.kind === "tool_error") return { text: `A step didn't work (${step.tool}): ${step.error}`, tone: "error" };
  return null;
}

/** The model is asked for plain text, but strip stray markdown in case it adds some anyway. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/(\*\*|__|`)/g, "")
    .replace(/^\s*\*\s+/gm, "- ");
}

// ---- Small formatting helpers ----

export function timeAgo(iso: string, now: number): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : new Date(iso).toLocaleDateString();
}

const SPECIES_ICONS: Record<string, string> = { Dog: "🐶", Cat: "🐱" };
export const speciesIcon = (species: string) => SPECIES_ICONS[species] ?? "🐾";

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
