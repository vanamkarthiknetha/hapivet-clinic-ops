-- Idempotent schema: safe to run on every API start.

CREATE TABLE IF NOT EXISTS pets (
  id                     SERIAL PRIMARY KEY,
  name                   TEXT NOT NULL,
  species                TEXT NOT NULL CHECK (species IN ('Dog', 'Cat', 'Other')),
  breed                  TEXT,
  owner_name             TEXT NOT NULL,
  owner_phone            TEXT,
  food_brand             TEXT,
  medication             TEXT,           -- active ingredient, e.g. 'carprofen'
  adverse_event_reports  INTEGER,        -- filled in by the background safety scan
  last_scanned_at        TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Drafted by the agent; a vet approves or dismisses each one (human in the loop).
CREATE TABLE IF NOT EXISTS followups (
  id          SERIAL PRIMARY KEY,
  pet_id      INTEGER NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS followups_pet_id_idx ON followups (pet_id);
-- At most one pending draft per pet, so re-running the agent never duplicates drafts.
CREATE UNIQUE INDEX IF NOT EXISTS followups_one_pending_per_pet ON followups (pet_id) WHERE status = 'pending';

-- One row per agent run; steps is the full trace shown in the UI.
CREATE TABLE IF NOT EXISTS agent_runs (
  id           SERIAL PRIMARY KEY,
  goal         TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  steps        JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ
);
-- At most one run in progress. The database enforces it, so two clicks can't race past it.
CREATE UNIQUE INDEX IF NOT EXISTS agent_runs_one_running ON agent_runs ((status)) WHERE status = 'running';
