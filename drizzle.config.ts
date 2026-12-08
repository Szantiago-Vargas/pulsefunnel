import { defineConfig } from "drizzle-kit";

// The fallback keeps schema generation usable without a live database because
// `drizzle-kit generate` only inspects the schema files.
const databaseUrl =
  process.env.DATABASE_URL ??
  "postgresql://pulsefunnel:pulsefunnel@localhost:5432/pulsefunnel";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
