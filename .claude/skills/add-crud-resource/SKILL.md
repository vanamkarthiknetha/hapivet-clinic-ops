---
name: add-crud-resource
description: Add a new database-backed resource (table + REST CRUD + UI) to Clinic Ops, following the existing pets pattern. Use for requests like "add appointments", "add owners table", "store X in the database".
---

# Add a CRUD resource

Copy the shape of `server/src/pets/` and the Patients tab exactly. Don't invent a new structure.

## Server
1. **Table**: append `CREATE TABLE IF NOT EXISTS <things> (...)` to `server/src/db/schema.sql`.
   Use `SERIAL` ids, `TIMESTAMPTZ` timestamps, `CHECK` constraints for enums, and FKs with `ON DELETE` rules.
   For a change to an existing table, add an idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
2. **Schema**: `server/src/<things>/<thing>Schema.ts` holds the zod input schema plus the row type. Build fields from the
   shared rules in `server/src/lib/validation.ts` (`words`, `personName`, `phone`, `optional`, `text`, `IdSchema`).
   Their messages are shown to users next to the field, so write new ones in plain words with an example.
3. **Repository**: `server/src/<things>/<thing>Repository.ts` holds the parameterised SQL and nothing else.
4. **Routes**: `server/src/<things>/<thing>Routes.ts` parses input with zod, calls the repository, and publishes `<things>.changed` after writes.
5. **Register**: `await app.register(<thing>Routes)` in `server/src/server.ts`.
6. **Events**: add `{ type: "<things>.changed" }` to `ClinicEvent` (server `events/eventBus.ts` and `web/src/types.ts`).
7. **Seed data** (optional): a `server/src/db/demo<Things>.ts` list, inserted through the repository in `db/migrate.ts`,
   plus a test that every demo row passes the schema (see `server/test/petSchema.test.ts`).

## Web
8. **Data**: types in `web/src/types.ts`, calls in `web/src/api.ts`, then load it in `web/src/useClinicData.ts`
   (`useLoader`, reload on `<things>.changed` and on reconnect).
9. **Tab**: `web/src/components/<Things>Tab.tsx`, modelled on `PatientsTab.tsx`:
   `TabHeader` (action + counts + one-line help), search and filter `Tabs`, a `data-table`, `usePagination` + `<Pagination>`,
   and add/edit in a `<Modal>` with a sectioned form like `PetForm.tsx`, which shows `ApiError.fieldErrors` under each field.
   Register the tab in `App.tsx`. Put user-facing wording that derives from data in `presentation.ts`.
10. **MCP (optional)**: if the agent should read or write it, add a tool in `server/src/mcp/clinicMcpServer.ts`.

## Done when
`npm run typecheck && npm test` pass in `server/`, `npm run typecheck` passes in `web/`, and the run-stack smoke test works.
Try invalid input in the form: each bad field shows its own message.
