// Entry point #2: the background worker. It registers the cron schedule and consumes
// scan jobs from the queue. Runs as its own process/container so slow jobs never block the API.
import { Worker } from "bullmq";
import { config } from "./config";
import { publish } from "./events/eventBus";
import { runSafetyScan } from "./jobs/safetyScanJob";
import { createBullConnection, scheduleRecurringScan, SCAN_QUEUE_NAME, type ScanJobData } from "./jobs/scanQueue";

const worker = new Worker<ScanJobData>(SCAN_QUEUE_NAME, runSafetyScan, {
  connection: createBullConnection(),
  concurrency: 1, // one scan at a time
});

worker.on("failed", (job, error) => {
  void publish({ type: "scan.failed", jobId: job?.id ?? "unknown", error: error.message }); // publish never throws
});
// Without an "error" listener a Redis hiccup would crash the process.
worker.on("error", (error) => console.error("Worker error:", error));

await scheduleRecurringScan();
console.log(`Worker ready - safety scan scheduled with cron "${config.SCAN_CRON}"`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void worker.close().then(() => process.exit(0)));
}
