import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;

let cachedDatabase: Database | null = null;

export function getDb(): Database {
  if (cachedDatabase) {
    return cachedDatabase;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    // Throwing here, instead of at import time, keeps `npm run build` usable
    // while the database is unavailable because pages are rendered on demand.
    throw new Error("DATABASE_URL is not set.");
  }

  const pool = new Pool({ connectionString });
  cachedDatabase = drizzle(pool, { schema });
  return cachedDatabase;
}

// The proxy defers pool creation until the first real query so importing this
// module during a build never opens a connection.
export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const instance: Record<string | symbol, unknown> = getDb() as unknown as Record<
      string | symbol,
      unknown
    >;
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
