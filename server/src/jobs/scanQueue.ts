// The job queue (BullMQ on Redis). A queue is point-to-point: each job is taken by
// exactly ONE worker - unlike pub/sub, where every subscriber gets every event.
import { Queue } from "bullmq";
import { config } from "../config";
import { createRedis } from "../lib/redis";

export const SCAN_QUEUE_NAME = "safety-scan";
export type ScanJobData = { trigger: "cron" | "manual" };

/** BullMQ requires maxRetriesPerRequest: null on its Redis connections. */
export function createBullConnection() {
  return createRedis({ maxRetriesPerRequest: null });
}

let queue: Queue<ScanJobData> | undefined;

function scanQueue(): Queue<ScanJobData> {
  queue ??= new Queue<ScanJobData>(SCAN_QUEUE_NAME, { connection: createBullConnection() });
  return queue;
}

const keepRecentJobs = { removeOnComplete: 50, removeOnFail: 50 };

/**
 * Producer: adds one scan job right now (the "Run scan now" button).
 * Returns null if a scan is already waiting or running - one is enough, and each costs openFDA calls.
 */
export async function enqueueScan(trigger: ScanJobData["trigger"]): Promise<string | null> {
  const { waiting, active } = await scanQueue().getJobCounts("waiting", "active");
  if (waiting + active > 0) return null;
  const job = await scanQueue().add("scan", { trigger }, keepRecentJobs);
  return job.id ?? null;
}

/** The cron: BullMQ adds a scan job on this schedule. Upsert = safe to call on every start. */
export async function scheduleRecurringScan(): Promise<void> {
  await scanQueue().upsertJobScheduler(
    "safety-scan-cron",
    { pattern: config.SCAN_CRON },
    { name: "scan", data: { trigger: "cron" }, opts: keepRecentJobs },
  );
}
