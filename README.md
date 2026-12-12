# Clinic Ops: HapiVet take-home

A small operations app for a veterinary clinic that covers all three tasks in one product:

| Task | What it does here | Code |
|---|---|---|
| **1. CRUD + cloud DB** | Manage patients (pets) in Postgres; runs on local Docker Postgres or cloud Postgres (Neon/Supabase) | `server/src/pets/`, `web/src/components/PetsPanel.tsx` |
| **2. Agent**: orchestrator, scraper, MCP connector, 1 API | An LLM (Gemini, OpenAI or Claude) checks the latest FDA recalls and openFDA adverse-event data against our patients, then drafts follow-ups for a vet to approve | `server/src/agent/`, `server/src/mcp/` |
| **3. Cron + pub/sub** | A cron queues a long-running "safety scan"; a worker processes it and publishes progress over Redis pub/sub to the UI (SSE) and, optionally, to the agent | `server/src/jobs/`, `server/src/events/`, `server/src/worker.ts` |

Inspired by HapiVet's own product: the agent drafts and a vet approves, the same pattern as Dr. K.

## Quick start (Docker, about 2 minutes)

Prerequisite: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose v2).

```bash
git clone <this-repo> && cd <this-repo>
cp .env.example .env            # add one LLM key: GEMINI_API_KEY (free tier), OPENAI_API_KEY or ANTHROPIC_API_KEY
docker compose up --build
```

Open **http://localhost:5173**. The database is created and seeded automatically with 32 demo patients ([server/src/db/demoPets.ts](server/src/db/demoPets.ts)).

- Live code sync while developing: `docker compose up --build --watch`
- Reset all data: `docker compose down -v`

### Using a cloud database
Create a free Postgres on [Neon](https://neon.tech) (or Supabase) and set it in `.env`:
```
DATABASE_URL=postgres://user:pass@ep-xxx.neon.tech/clinic?sslmode=require
```
Tables and seed data are created on first start. Redis can be moved to the cloud the same way (`REDIS_URL=rediss://...` from Upstash).

### Without Docker
Needs Node 22+ and a reachable Postgres and Redis (set `DATABASE_URL` / `REDIS_URL` in `.env`).
```bash
cd server && npm install && npm run dev          # API on :4000
cd server && npm run dev:worker                  # worker (second terminal)
cd web && npm install && npm run dev             # UI on :5173
```

## Demo script

The dashboard is built around one job for clinic staff: **review the messages the app drafts**. Everything else runs by itself:

> automatic safety check (every 10 min) → a patient is flagged for the first time → the AI assistant investigates on its own → a draft message appears in **Messages to review** → staff approve or dismiss it.

The **sidebar** shows the selected patient (alerts, owner, other pets) and a clinic overview. The **patient strip** labels each fact and carries the medication alert. The status line at the top right says the app is monitoring, or what it is busy with. There are three tabs: *Messages to review*, *Patients* and *Activity*.

1. **CRUD** (*Patients* tab): add or edit a patient in the popup form, or delete one. The server validates every field (zod) and the form shows each message next to its field, e.g. letters in a phone number. Search, filter (*Needs review*, *On medication*) and page through the list, 10 per page. Click a row to open it in the sidebar.
2. **Cron + queue + pub/sub** (*Activity* tab, *Automatic safety checks*): watch a scheduled check or press **Check now**. The progress bar and plain-English feed update live from the worker. Pets at or above `ALERT_THRESHOLD` reports are flagged everywhere at once.
3. **Agent, triggered by pub/sub**: add a patient on `carprofen` and press **Check now**. The check flags it as *new*, and the agent starts by itself (*Activity* tab, *AI assistant*) and drafts a message. **Investigate now** runs it by hand. Tick **Show technical details** to see each tool call with its type:
   - `SCRAPER`: `scrape_fda_recalls` reads fda.gov's recall table (it currently includes *OC Raw* freeze-dried chicken hearts).
   - `MCP`: `find_pets` / `list_pets` look up our patients through the clinic MCP server.
   - `API`: `openfda_adverse_events` queries openFDA.
   - `MCP`: `create_followup_draft` saves drafts.
4. **Human in the loop** (*Messages to review* tab): each draft shows the AI's reason, the **patient record on file** (so a wrong claim stands out), and the message. Approve or dismiss it; decided ones move to *Reviewed*.

Only *new* flags start the agent: the same pets stay flagged scan after scan, and re-investigating them every 10 minutes would waste LLM calls. Set `AUTO_AGENT_ON_ALERT=false` to only run it by hand.

## Architecture

```mermaid
flowchart LR
  UI[React UI] -- REST --> API[API server - Fastify]
  API -- SSE live events --> UI
  API --> PG[(Postgres)]
  CRON((cron schedule)) --> Q[[BullMQ queue - Redis]]
  API -- Check now --> Q
  Q --> W[Worker - safety scan]
  W --> FDA1[openFDA API]
  W --> PG
  W -- publish --> PS{{Redis pub/sub}}
  PS -- subscribe --> API
  API -- POST /agent/runs --> O[Orchestrator - LLM tool-use loop]
  PS -. scan.completed with alerts .-> O
  O --> S[Scraper: fda.gov recalls]
  O --> FDA2[API: openFDA adverse events]
  O -- MCP stdio --> M[Clinic MCP server] --> PG
  O -- publish steps --> PS
```

- **Two processes**: `server.ts` (HTTP) and `worker.ts` (cron + queue consumer) run from the same image as separate containers, so slow jobs never block requests.
- **Queue vs pub/sub**: the queue gives each job to exactly one worker; pub/sub gives each event to every subscriber (the browsers via SSE, and the agent's subscriber).
- **Orchestrator** (`agent/orchestrator.ts`): a plain loop of about 40 lines with no framework. It sends the goal and tools to the model, runs the requested tools, and returns the results until the model answers without asking for a tool. Each step is stored in `agent_runs` and published live. It stops after 12 turns, and failing tools are returned to the model as errors.
- **Provider-neutral LLM layer** (`agent/llm/`): the orchestrator only talks to an `LlmSession` interface (`next()` / `addToolResults()`). There are two adapters: Anthropic, and OpenAI-compatible, which serves both OpenAI and Gemini (through Google's OpenAI-compatible endpoint). The provider is picked by whichever API key is set.
- **One tool interface**: local tools (`defineTool`, where one zod schema is both the JSON schema the model sees and the input validator) and MCP tools (discovered at runtime with `listTools`) are adapted to the same `AgentTool` shape.
- **MCP server** (`mcp/clinicMcpServer.ts`): a standard stdio MCP server. The orchestrator uses it, and Claude Code can use it too (`.mcp.json`).

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | (none) | Set one; needed for the agent only |
| `LLM_PROVIDER` | first provider with a key | Force `gemini`, `openai` or `anthropic` |
| `LLM_MODEL` | `gemini-2.5-flash` / `gpt-4.1-mini` / `claude-opus-5-5` | Model used by the orchestrator |
| `DATABASE_URL` | Docker Postgres | Any Postgres, e.g. Neon (`?sslmode=require`) |
| `REDIS_URL` | Docker Redis | Any Redis, e.g. Upstash (`rediss://`) |
| `SCAN_CRON` | `*/10 * * * *` | How often the scan is queued (stays within openFDA's keyless quota) |
| `OPENFDA_API_KEY` | (none) | Optional free key; raises openFDA's limit from 1,000 to 120,000 requests/day. The scan asks once per (ingredient, species), so 32 demo pets cost 5 requests per scan |
| `ALERT_THRESHOLD` | `30000` | openFDA report count that raises an alert |
| `AUTO_AGENT_ON_ALERT` | `true` | Start the agent automatically when a scan flags patients that weren't flagged before |

## API

| Method | Path | |
|---|---|---|
| GET/POST | `/api/pets` | list / create |
| GET/PUT/DELETE | `/api/pets/:id` | read / update / delete |
| GET | `/api/followups` · PATCH `/api/followups/:id` | list drafts / approve or dismiss |
| POST | `/api/jobs/scan` | queue a scan now |
| POST | `/api/agent/runs` · GET `/api/agent/runs[/:id]` | start a run / list runs / get a run with its trace |
| GET | `/api/events` | Server-Sent Events stream of every `ClinicEvent` |
| GET | `/api/settings` | alert level, scan schedule and auto-investigate flag, so the UI can explain itself |

## Tests

```bash
cd server && npm run typecheck && npm test   # unit tests: scraper parsing, input validation
cd web && npm run typecheck
```

## AI-native workflow (Claude Code)

The repo is set up so a coding agent can work on it safely:
- `CLAUDE.md`: architecture map, commands, conventions, gotchas, definition of done.
- `.claude/skills/`: `run-stack` (start, smoke-test, debug), `add-crud-resource`, `add-agent-tool`, `add-background-job`. These are step-by-step recipes that keep new code consistent with the existing patterns.
- `.claude/agents/code-reviewer.md`: a review subagent that checks changes against the conventions.
- `.claude/settings.json`: pre-approved safe commands; `.env` is never read.
- `.mcp.json`: Claude Code connects to the same clinic MCP server the app's agent uses (with the stack running).

## Safeguards

- **One agent run at a time** and **one pending draft per pet**. Both are enforced by unique indexes in Postgres, so double clicks or the auto-trigger can't race past them (409 / the existing draft is returned).
- **A vet decides once**: only pending drafts can be approved or dismissed (409 otherwise).
- **No stale safety data**: changing a pet's medication clears its scan result, and a scan never writes a count onto a pet whose medication changed mid-scan. An unknown ingredient shows "no data", not "0 reports".
- **Only one queued manual scan**; the button is disabled while scanning.
- **Resilient live updates**: event publishing is best-effort with a 2 s timeout, Redis errors never crash a process, and the browser reconnects its event stream on its own.

## Trade-offs and next steps

- Owner details are columns on `pets` to keep scope small. Next step: an `owners` table (1-to-many) plus appointments.
- No authentication; next would be clinic-staff login and role-based access to approvals.
- openFDA report counts are signals, not causation. The agent is instructed never to diagnose or suggest doses.
- The FDA scraper depends on fda.gov's table markup. Parsing is isolated in `parseRecallsTable` and unit-tested, so a layout change is a one-function fix.
- Production: a compiled build instead of `tsx`, migrations with a tool such as node-pg-migrate, retries and back-off on external calls, and tracing.
