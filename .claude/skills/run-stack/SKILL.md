---
name: run-stack
description: Start, check, debug or reset the Clinic Ops stack (Postgres, Redis, API, worker, web), with Docker Compose or with cloud services and three terminals. Use when asked to run the app, see logs, verify a change end to end, or fix a service that won't start.
---

# Run and verify the stack

## Start: Docker (everything local)
```bash
cp -n .env.example .env          # once; add one LLM key (GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY)
docker compose up --build -d     # or: docker compose up --build --watch (live code sync)
docker compose ps                # all services should be running / healthy
```

## Start: without Docker (cloud Postgres + Redis, e.g. Neon + Upstash)
Set `DATABASE_URL` (with `?sslmode=require`) and `REDIS_URL` (Upstash needs `rediss://`) in `.env`, then run each in its own terminal:
```bash
cd server && npm install && npm start            # API on :4000 (creates tables and demo data)
cd server && npm run start:worker                # cron + queue consumer
cd web && npm install && npm run dev             # UI on :5173
```
`tsx` doesn't watch: restart the API or worker after changing server code.

## Smoke test (run after any change)
```bash
curl -s http://localhost:4000/api/health                                   # {"ok":true}
curl -s http://localhost:4000/api/settings                                 # alert level, schedule, auto-investigate
curl -s http://localhost:4000/api/pets                                     # seeded pets
curl -s -X POST http://localhost:4000/api/jobs/scan                        # queue a scan now (409 if one is running)
curl -s -N http://localhost:4000/api/events                                # live events (Ctrl+C to stop)
curl -s -X POST http://localhost:4000/api/agent/runs -H "content-type: application/json" -d "{}"   # start the agent
```
Then open http://localhost:5173: the Activity tab shows the scan and the agent live; drafts appear in Messages to review.

## MCP server for Claude Code
`.mcp.json` starts `server/src/mcp/clinicMcpServer.ts` with node, so it needs `server/node_modules` and a `DATABASE_URL`
your machine can reach. With Docker only (Postgres has no host port), use instead:
`"command": "docker", "args": ["compose", "exec", "-T", "server", "node", "--import", "tsx", "src/mcp/clinicMcpServer.ts"]`.

## Debug
- Logs: `docker compose logs -f server worker`, or the API and worker terminals.
- Agent run says `No LLM API key set`: add a key to `.env` and restart the API.
- Model not found: set `LLM_MODEL` to a model your key can use.
- Redis `ECONNRESET` with Upstash: the URL must start with `rediss://`.
- "A scan is already queued or running" when nothing seems to run: check the queue (jobs waiting or active in BullMQ);
  a scheduled scan may simply be in progress.
- Scraper errors: fda.gov changed its layout or blocked the request. Check `parseRecallsTable` against the live HTML.
- Schema changes don't apply: `schema.sql` only creates what is missing. Reset with `docker compose down -v`.
- Windows: if Vitest fails at `describe` with "Cannot read properties of undefined (reading 'config')" under Git Bash, run the tests from PowerShell.

## Checks before finishing
```bash
cd server && npm run typecheck && npm test
cd web && npm run typecheck
```
