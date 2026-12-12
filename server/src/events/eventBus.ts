// Pub/sub over a Redis channel. Any process (API, worker, agent) can publish;
// every subscriber receives every event. The API forwards them to browsers via SSE.
import type { Redis } from "ioredis";
import type { AgentStep } from "../agent/agentRunRepository";
import { errorMessage } from "../lib/errors";
import { createRedis } from "../lib/redis";

export const EVENTS_CHANNEL = "clinic-events";

export type ClinicEvent =
  | { type: "pets.changed" }
  | { type: "scan.started"; jobId: string; trigger: string; total: number }
  | { type: "scan.progress"; jobId: string; done: number; total: number; petId: number; petName: string; medication: string; reports: number | null; error?: string }
  | { type: "scan.alert"; jobId: string; petId: number; petName: string; medication: string; reports: number }
  | { type: "scan.completed"; jobId: string; scanned: number; alerts: number; newAlerts: string[] }
  | { type: "scan.failed"; jobId: string; error: string }
  | { type: "agent.started"; runId: number; goal: string }
  | { type: "agent.step"; runId: number; step: AgentStep }
  | { type: "agent.finished"; runId: number; status: "completed" | "failed"; summary: string };

/** Every published event gets a timestamp. */
export type PublishedEvent = ClinicEvent & { at: string };

const PUBLISH_TIMEOUT_MS = 2000;
let publisher: Redis | undefined;

/**
 * Best effort: events are live notifications, not the source of truth (that is Postgres),
 * so a Redis problem is logged - after at most PUBLISH_TIMEOUT_MS - instead of failing
 * or stalling the operation that published.
 */
export async function publish(event: ClinicEvent): Promise<void> {
  publisher ??= createRedis();
  const message: PublishedEvent = { ...event, at: new Date().toISOString() };
  try {
    await Promise.race([publisher.publish(EVENTS_CHANNEL, JSON.stringify(message)), rejectAfter(PUBLISH_TIMEOUT_MS)]);
  } catch (error) {
    console.error(`Could not publish ${event.type}: ${errorMessage(error)}`);
  }
}

function rejectAfter(ms: number): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms).unref());
}

/**
 * Subscribes to all clinic events. A Redis connection in subscriber mode can't
 * run other commands, so each subscription gets its own connection.
 * Returns a function that unsubscribes.
 */
export function subscribe(handler: (event: PublishedEvent) => void): () => Promise<void> {
  const subscriber = createRedis();
  subscriber.subscribe(EVENTS_CHANNEL).catch((error) => console.error(`Could not subscribe: ${errorMessage(error)}`));
  subscriber.on("message", (_channel, message) => {
    try {
      handler(JSON.parse(message) as PublishedEvent);
    } catch (error) {
      console.error(`Ignored a malformed event: ${errorMessage(error)}`); // never let one bad message crash the process
    }
  });
  return async () => {
    await subscriber.quit();
  };
}
