---
name: add-background-job
description: Add a scheduled or on-demand background job (BullMQ queue + worker) whose progress is published over Redis pub/sub to the UI or the agent. Use for requests like "run X every night", "process Y in the background", "notify the UI when Z finishes".
---

# Add a background job

Model it on the safety scan: `server/src/jobs/scanQueue.ts` + `safetyScanJob.ts` + `worker.ts`.

1. **Queue**: in `server/src/jobs/<job>Queue.ts`, create a `Queue` with `createBullConnection()`, an `enqueue<Job>()` producer,
   and, if recurring, a `schedule<Job>()` using `upsertJobScheduler` (idempotent; the cron pattern comes from `config.ts`).
2. **Processor**: `server/src/jobs/<job>Job.ts` exports `async (job) => result`.
   - Publish `<job>.started` / `.progress` / `.completed` events with `publish()`.
   - Catch per-item errors so one bad item doesn't fail the whole job; let unexpected errors throw (BullMQ marks the job failed).
   - Calling a rate-limited API? Cache repeated lookups within one run (see the `lookups` map in `safetyScanJob.ts`).
3. **Worker**: in `server/src/worker.ts`, add `new Worker(QUEUE_NAME, processor, { connection: createBullConnection() })` and call the schedule function.
4. **Events**: add the event types to `ClinicEvent` in `server/src/events/eventBus.ts` **and** `web/src/types.ts`.
5. **Trigger**: optional `POST /api/jobs/<job>` route (see `jobRoutes.ts`). Answer 409 when one is already queued or running;
   the UI shows that as a calm notice, not an error.
6. **Consumers**:
   - **UI**: a live-state hook like `web/src/useSafetyCheck.ts` (`useClinicEvents` + `useOnReconnect`), called in `App.tsx`
     so its state survives tab switches; render it as a section in `ActivityTab.tsx`. Put the feed wording in `presentation.ts`.
   - **Server**: `subscribe()` (see `agent/scanAlertSubscriber.ts`). If the reaction is expensive (like starting the LLM agent),
     trigger it on *new* results only, never on every run: a recurring job repeats the same findings.

Remember: the queue delivers each job to ONE worker; pub/sub delivers each event to EVERY subscriber.
Events published while a browser is disconnected are lost, which is why the UI refetches on reconnect.
