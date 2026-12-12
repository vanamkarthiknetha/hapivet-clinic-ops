# Clinic Ops

A small vet-clinic app with three parts:
1. **CRUD**: patients (pets) in Postgres.
2. **Agent**: an orchestrator (LLM tool-use loop; Gemini, OpenAI or Claude) with a web scraper, a REST API tool, and an MCP connector.
3. **Cron + queue + pub/sub**: a scheduled background scan whose progress streams live to the UI.

## Layout

```
server/src/
  server.ts, worker.ts        entry points: API process, background-worker process
  config.ts                   all env vars, validated with zod (the only place that reads process.env)
  db/                         pool, schema.sql (idempotent, applied on API start), seed data
  pets/, followups/           feature folders: <x>Schema.ts (zod) -> <x>Repository.ts (SQL) -> <x>Routes.ts (Fastify)
  events/                     eventBus.ts (Redis pub/sub + the ClinicEvent union), eventRoutes.ts (SSE)
  jobs/                       scanQueue.ts (BullMQ queue + cron), safetyScanJob.ts (processor), jobRoutes.ts
  integrations/               openFda.ts (REST API), fdaRecallsScraper.ts (scraper); no agent code here
  agent/                      orchestrator.ts (the loop), tools/ (AgentTool adapters), agentRunRepository.ts
  agent/llm/                  LlmSession interface + adapters (anthropic, openai-compatible = OpenAI & Gemini)
  mcp/clinicMcpServer.ts      MCP server (stdio) exposing clinic DB tools
  settings/                   GET /api/settings: alert level + schedule, so the UI can explain itself
web/src/                      React + Vite; api.ts (fetch), hooks.ts (shared SSE + loader), useClinicData / useSafetyCheck /
                              useAssistant (shared + live state), presentation.ts (all user-facing wording), components/ (one tab or card per file)
```

## Commands

- Run everything: `docker compose up --build` (add `--watch` to sync code edits). UI at http://localhost:5173, API at :4000.
- Without Docker (cloud DB + Redis): `npm start` and `npm run start:worker` in `server/`, `npm run dev` in `web/`. `tsx` doesn't watch: restart after server edits.
- Server checks: `cd server && npm run typecheck && npm test`
- Web checks: `cd web && npm run typecheck`
- Reset the database: `docker compose down -v`

## Conventions

- Keep code small, readable and reusable. One responsibility per file. Reuse existing helpers (`errorMessage`, `defineTool`, `publish`, the field rules in `lib/validation.ts`; in the web: `useLoader`, `useClinicEvents`, `useOnReconnect`, `usePagination`, `TabHeader`, `Modal`, `ApiError`) instead of re-implementing them.
- SQL lives only in `*Repository.ts` files, always with parameters (`$1`), never string-built.
- Validate every external input with zod: request bodies and params, tool inputs, env vars. `ZodError` becomes a 400 in `server.ts`, and the UI shows each issue under its field, so the server schema is the only place rules live. Write messages for clinic staff, with an example.
- New event types: add them to `ClinicEvent` in `server/src/events/eventBus.ts` **and** mirror them in `web/src/types.ts`.
- Agent tools: local tools use `defineTool` (one zod schema = description + validation); clinic-data tools go in the MCP server.
- The orchestrator only knows `LlmSession`; provider-specific code stays in `agent/llm/`. A new provider = one adapter + one entry in `createLlmSession.ts`.
- The UI is for clinic staff, not engineers: user-facing wording lives in `web/src/presentation.ts`; technical detail goes behind a toggle (see "Show technical details").
- Expensive reactions (the LLM agent) run only on *new* findings, never on every scheduled run.
- Comments explain *why*, not what.

## Gotchas

- `mcp/clinicMcpServer.ts` speaks MCP over **stdout**: never `console.log` there or in anything it imports (use `console.error`). `config.ts` loads dotenv with `quiet: true` for this reason.
- Create Redis connections only via `createRedis()` (it adds the error listener that stops crashes). BullMQ connections need `maxRetriesPerRequest: null`; use `createBullConnection()`.
- Cloud Redis (Upstash) needs TLS: the URL must start with `rediss://`.
- A Redis connection in subscribe mode can't publish; `eventBus.ts` keeps them separate.
- In React event handlers, update state with functional updates: several SSE events can arrive between renders.

## Definition of done

Typecheck and tests pass for every package you touched, and the README still matches the behaviour.
