import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` writes SQL files to ./migrations from the schema and
// needs no database. The server applies them on startup (server/migrate.ts).
export default defineConfig({
  out: "./migrations",
  schema: "./shared/schema.ts",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL || "mysql://localhost:3306/guyana_civic",
  },
});
