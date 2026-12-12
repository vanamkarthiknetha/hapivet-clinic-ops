---
name: run-stack
description: Start, check, debug or reset the Clinic Ops stack (Postgres, Redis, API, worker, web) with Docker Compose. Use when asked to run the app, see logs, verify a change end to end, or fix a container that won't start.
---

# Run and verify the stack

## Start
```bash
cp -n .env.example .env          # once; add one LLM key (GEMINI_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY)
docker compose up --build -d     # or: docker compose up --build --watch (live code sync)
docker compose ps                # all services should be running / healthy
```

## Smoke test (run after any change)
```bash
curl -s http://localhost:4000/api/health                                   # {"ok":true}
curl -s http://localhost:4000/api/pets                                     # seeded pets
curl -s -X POST http://localhost:4000/api/jobs/scan                        # queue a scan now
docker compose logs worker --since 1m                                      # scan progress
curl -s -N http://localhost:4000/api/events                                # live events (Ctrl+C to stop)
curl -s -X POST http://localhost:4000/api/agent/runs -H "content-type: application/json" -d "{}"   # start the agent
```
Then open http://localhost:5173 and watch the scan feed and the agent trace.

## Debug
- `docker compose logs -f server worker` shows API and worker logs.
- Agent run says `No LLM API key set`: add a key to `.env`, then `docker compose up -d server`.
- Model not found: set `LLM_MODEL` to a model your key can use.
- Scraper errors: fda.gov changed its layout or blocked the request. Check `parseRecallsTable` against the live HTML.
- Schema changes don't apply: `schema.sql` only creates what is missing. Reset with `docker compose down -v`.

## Checks before finishing
```bash
cd server && npm run typecheck && npm test
cd web && npm run typecheck
```
