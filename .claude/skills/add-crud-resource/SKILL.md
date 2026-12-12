---
name: add-crud-resource
description: Add a new database-backed resource (table + REST CRUD + UI) to Clinic Ops, following the existing pets pattern. Use for requests like "add appointments", "add owners table", "store X in the database".
---

# Add a CRUD resource

Copy the shape of `server/src/pets/` exactly. Don't invent a new structure.

1. **Table**: append `CREATE TABLE IF NOT EXISTS <things> (...)` to `server/src/db/schema.sql`.
   Use `SERIAL` ids, `TIMESTAMPTZ` timestamps, `CHECK` constraints for enums, and FKs with `ON DELETE` rules.
   For a change to an existing table, add an idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
2. **Schema**: `server/src/<things>/<thing>Schema.ts` holds the zod input schema plus the row type. Reuse the `optionalText` pattern for optional strings.
3. **Repository**: `server/src/<things>/<thing>Repository.ts` holds the parameterised SQL and nothing else.
4. **Routes**: `server/src/<things>/<thing>Routes.ts` parses input with zod, calls the repository, and publishes `<things>.changed` after writes.
5. **Register**: `await app.register(<thing>Routes)` in `server/src/server.ts`.
6. **Events**: add `{ type: "<things>.changed" }` to `ClinicEvent` (server `events/eventBus.ts` and `web/src/types.ts`).
7. **UI**: types in `web/src/types.ts`, calls in `web/src/api.ts`, then a panel component that uses
   `useLoader(api.list<Things>, [])` and `useClinicEvents` to reload on `<things>.changed`.
8. **MCP (optional)**: if the agent should read or write it, add a tool in `server/src/mcp/clinicMcpServer.ts`.
9. **Test**: a schema test like `server/test/petSchema.test.ts`.

Done when `npm run typecheck && npm test` pass in `server/`, `npm run typecheck` passes in `web/`, and the run-stack smoke test works.
