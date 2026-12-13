import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { createWorkerHost } from "@/lib/trading/worker-auth";
import type { AnyDb } from "@/lib/auth-service";

/** Owner-run: npm run worker:create-host -- "my-laptop". Prints the secret once. */
async function main() {
  const name = process.argv[2];
  if (!name) throw new Error('Usage: npm run worker:create-host -- "<host name>"');
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema }) as unknown as AnyDb;
  const h = await createWorkerHost(db, name);
  console.log(`Host created.\n  FW_HOST_ID=${h.hostId}\n  FW_HOST_SECRET=${h.secret}\nStore the secret now; it cannot be shown again.`);
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
