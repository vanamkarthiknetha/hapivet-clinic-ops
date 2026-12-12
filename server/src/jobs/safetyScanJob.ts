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

export async function runSafetyScan(job: Job<ScanJobData>): Promise<{ scanned: number; alerts: number }> {
  const jobId = job.id ?? "unknown";
  const pets = (await listPets()).filter((pet) => pet.medication);
  await publish({ type: "scan.started", jobId, trigger: job.data.trigger, total: pets.length });

  let alerts = 0;
  for (const [index, pet] of pets.entries()) {
    const medication = pet.medication!;
    let reports: number | null = null;
    let error: string | undefined;
    try {
      reports = await countAdverseEvents(medication, pet.species);
      await recordScanResult(pet.id, medication, reports);
    } catch (err) {
      error = errorMessage(err); // one failing pet must not stop the scan
    }

    const done = index + 1;
    await job.updateProgress(Math.round((done / pets.length) * 100));
    await publish({ type: "scan.progress", jobId, done, total: pets.length, petId: pet.id, petName: pet.name, medication, reports, error });

    if (reports !== null && reports >= config.ALERT_THRESHOLD) {
      alerts++;
      await publish({ type: "scan.alert", jobId, petId: pet.id, petName: pet.name, medication, reports });
    }
    await sleep(config.SCAN_STEP_DELAY_MS);
  }

  await publish({ type: "scan.completed", jobId, scanned: pets.length, alerts });
  return { scanned: pets.length, alerts };
}
