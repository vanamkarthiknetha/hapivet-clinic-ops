import { config, type LlmProvider } from "../../config";
import { createAnthropicSession } from "./anthropicSession";
import type { LlmSession, SessionOptions } from "./llmSession";
import { createOpenAiCompatibleSession } from "./openAiCompatibleSession";

type ProviderSetup = {
  apiKey: string | undefined;
  defaultModel: string;
  create: (options: SessionOptions) => LlmSession;
};

const GEMINI_OPENAI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai/";

const PROVIDERS: Record<LlmProvider, ProviderSetup> = {
  anthropic: { apiKey: config.ANTHROPIC_API_KEY, defaultModel: "claude-opus-5-5", create: createAnthropicSession },
  openai: { apiKey: config.OPENAI_API_KEY, defaultModel: "gpt-4.1-mini", create: (o) => createOpenAiCompatibleSession(o) },
  gemini: { apiKey: config.GEMINI_API_KEY, defaultModel: "gemini-2.5-flash", create: (o) => createOpenAiCompatibleSession(o, GEMINI_OPENAI_ENDPOINT) },
};

/** LLM_PROVIDER if set, otherwise the first provider that has an API key. */
export function activeProvider(): { name: LlmProvider; model: string } | null {
  const name = config.LLM_PROVIDER ?? (Object.keys(PROVIDERS) as LlmProvider[]).find((p) => PROVIDERS[p].apiKey);
  if (!name || !PROVIDERS[name].apiKey) return null;
  return { name, model: config.LLM_MODEL ?? PROVIDERS[name].defaultModel };
}

export function createLlmSession(options: Omit<SessionOptions, "apiKey" | "model">): LlmSession {
  const provider = activeProvider();
  if (!provider) throw new Error("No LLM API key set - add GEMINI_API_KEY, OPENAI_API_KEY or ANTHROPIC_API_KEY to .env and restart.");
  const { apiKey, create } = PROVIDERS[provider.name];
  return create({ ...options, apiKey: apiKey!, model: provider.model });
}
