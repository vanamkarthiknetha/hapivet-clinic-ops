import pg from "pg";
import { config } from "../config";

// One shared connection pool per process. Works with local Postgres and with
// cloud Postgres (Neon/Supabase) - for those, put ?sslmode=require in DATABASE_URL.
export const pool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 5 });
