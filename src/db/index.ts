import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Reuse the pool across hot reloads, otherwise development exhausts the connections.
const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool() {
  const pool = new Pool({ connectionString: env.DATABASE_URL, max: 5 });
  // Serverless Postgres closes idle connections. Without a listener that would crash the
  // process; with one, the pool simply opens a new connection for the next query.
  pool.on("error", (error) => console.warn("Database connection closed:", error.message));
  return pool;
}

const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });

/** For scripts, which would otherwise wait for idle connections before they exit. */
export const closeDatabase = () => pool.end();

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
