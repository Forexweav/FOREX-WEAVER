import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __fwPool?: Pool };

export function getDb(): Db {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const pool = (globalForDb.__fwPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }));
  return drizzle(pool, { schema });
}

export { schema };
