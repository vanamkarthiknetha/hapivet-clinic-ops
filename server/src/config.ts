// All configuration comes from environment variables, validated once at startup.
// Locally they are read from the repo-root .env file; in Docker, docker-compose passes them in.
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// quiet: true matters: the MCP server talks over stdout, so nothing else may print there.
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), quiet: true });

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const EnvSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().default("postgres://clinic:clinic@localhost:5432/clinic"),
  REDIS_URL: z.string().default("redis://localhost:6379"),

  // The agent's LLM: set one key. LLM_PROVIDER / LLM_MODEL are optional overrides.
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  OPENAI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  ANTHROPIC_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  LLM_PROVIDER: z.preprocess(emptyToUndefined, z.enum(["anthropic", "openai", "gemini"]).optional()),
  LLM_MODEL: z.preprocess(emptyToUndefined, z.string().optional()),

  // Optional free key: raises openFDA's limit from 1,000 to 120,000 requests/day.
  OPENFDA_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  // Cron pattern for the background safety scan (default: every 10 minutes, within openFDA's keyless quota).
  SCAN_CRON: z.preprocess(emptyToUndefined, z.string().default("*/10 * * * *")),
  // Pause between pets so the long-running job is visible in the UI (and polite to openFDA).
  SCAN_STEP_DELAY_MS: z.coerce.number().default(1500),
  // A medication with at least this many openFDA adverse-event reports raises an alert.
  ALERT_THRESHOLD: z.coerce.number().default(30000),
  // When true, the agent subscribes to scan results and investigates alerts automatically.
  AUTO_AGENT_ON_ALERT: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).default("false")).transform((v) => v === "true"),
});

export const config = EnvSchema.parse(process.env);
export type LlmProvider = NonNullable<typeof config.LLM_PROVIDER>;
