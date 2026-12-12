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
  | { type: "scan.completed"; jobId: string; scanned: number; alerts: number }
  | { type: "scan.failed"; jobId: string; error: string }
  | { type: "agent.started"; runId: number; goal: string }
  | { type: "agent.step"; runId: number; step: AgentStep }
  | { type: "agent.finished"; runId: number; status: "completed" | "failed"; summary: string };

/** Every published event gets a timestamp. */
export type PublishedEvent = ClinicEvent & { at: string };

let publisher: Redis | undefined;

/**
 * Best effort: events are live notifications, not the source of truth (that is Postgres),
 * so a Redis problem is logged instead of failing the operation that published.
 */
export async function publish(event: ClinicEvent): Promise<void> {
  publisher ??= createRedis();
  const message: PublishedEvent = { ...event, at: new Date().toISOString() };
  try {
    await publisher.publish(EVENTS_CHANNEL, JSON.stringify(message));
  } catch (error) {
    console.error(`Could not publish ${event.type}: ${errorMessage(error)}`);
  }
}

/**
 * Subscribes to all clinic events. A Redis connection in subscriber mode can't
 * run other commands, so each subscription gets its own connection.
 * Returns a function that unsubscribes.
 */
export function subscribe(handler: (event: PublishedEvent) => void): () => Promise<void> {
  const subscriber = createRedis();
  subscriber.subscribe(EVENTS_CHANNEL).catch((error) => console.error(`Could not subscribe: ${errorMessage(error)}`));
  subscriber.on("message", (_channel, message) => handler(JSON.parse(message) as PublishedEvent));
  return async () => {
    await subscriber.quit();
  };
}
