import type { FastifyInstance } from "fastify";
import { config } from "../config";

/** Settings the UI needs to explain itself (alert level, how often the safety check runs). */
export async function settingsRoutes(app: FastifyInstance) {
  app.get("/api/settings", async () => ({
    alertThreshold: config.ALERT_THRESHOLD,
    scanSchedule: describeCron(config.SCAN_CRON),
    autoInvestigate: config.AUTO_AGENT_ON_ALERT,
  }));
}

/** "*\/10 * * * *" -> "every 10 minutes"; any other pattern is shown as-is. */
function describeCron(pattern: string): string {
  const everyMinutes = /^\*\/(\d+) \* \* \* \*$/.exec(pattern);
  if (everyMinutes) return `every ${everyMinutes[1]} minutes`;
  return `on schedule "${pattern}"`;
}
