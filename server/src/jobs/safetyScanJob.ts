// The long-running background task. For every pet on a medication it asks openFDA
// how many adverse-event reports exist, saves the number, and publishes progress
// events that the UI (and optionally the agent) receive in real time.
import type { Job } from "bullmq";
import { config } from "../config";
import { publish } from "../events/eventBus";
import { countAdverseEvents } from "../integrations/openFda";
import { errorMessage } from "../lib/errors";
import { listPets, recordScanResult } from "../pets/petRepository";
import type { ScanJobData } from "./scanQueue";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// `reports` is the value saved by the previous scan (null if never scanned or the medication changed since).
const isFlagged = (reports: number | null): reports is number => reports !== null && reports >= config.ALERT_THRESHOLD;

export async function runSafetyScan(job: Job<ScanJobData>): Promise<{ scanned: number; alerts: number; newAlerts: string[] }> {
  const jobId = job.id ?? "unknown";
  const pets = (await listPets()).filter((pet) => pet.medication);
  await publish({ type: "scan.started", jobId, trigger: job.data.trigger, total: pets.length });

  // Many pets share a medication: ask openFDA once per (ingredient, species) per scan,
  // which keeps a large clinic inside openFDA's daily request limit.
  const lookups = new Map<string, Promise<number | null>>();

  let alerts = 0;
  const newAlerts: string[] = []; // flagged now but not after the previous scan: what is worth investigating
  for (const [index, pet] of pets.entries()) {
    const medication = pet.medication!;
    let reports: number | null = null;
    let error: string | undefined;
    const key = `${medication.toLowerCase()}|${pet.species}`;
    const isNewLookup = !lookups.has(key);
    if (isNewLookup) lookups.set(key, countAdverseEvents(medication, pet.species));
    try {
      reports = await lookups.get(key)!;
      await recordScanResult(pet.id, medication, reports);
    } catch (err) {
      error = errorMessage(err); // one failing pet must not stop the scan
    }

    const done = index + 1;
    await job.updateProgress(Math.round((done / pets.length) * 100));
    await publish({ type: "scan.progress", jobId, done, total: pets.length, petId: pet.id, petName: pet.name, medication, reports, error });

    if (isFlagged(reports)) {
      alerts++;
      if (!isFlagged(pet.adverse_event_reports)) newAlerts.push(pet.name);
      await publish({ type: "scan.alert", jobId, petId: pet.id, petName: pet.name, medication, reports });
    }
    if (isNewLookup) await sleep(config.SCAN_STEP_DELAY_MS); // paces real API calls (and keeps the demo watchable)
  }

  await publish({ type: "scan.completed", jobId, scanned: pets.length, alerts, newAlerts });
  return { scanned: pets.length, alerts, newAlerts };
}
