import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "../shared/schema.js";

// Connection settings come from DATABASE_URL (mysql://user:password@host:3306/name)
// or, when the password has characters that are awkward in a URL, from
// DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME.
export function databaseOptions(): mysql.PoolOptions | null {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return { uri: url };

  const user = process.env.DB_USER?.trim();
  const database = process.env.DB_NAME?.trim();
  if (!user || !database) return null;

  return {
    host: process.env.DB_HOST?.trim() || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user,
    password: process.env.DB_PASSWORD ?? "",
    database,
  };
}

const options = databaseOptions();

export const isDatabaseConfigured = options !== null;

if (!isDatabaseConfigured) {
  console.warn("No database configured - using in-memory storage. Data will be lost on restart.");
}

// Shared hosting caps connections per account, so keep the pool small
export const pool = options ? mysql.createPool({ ...options, connectionLimit: 5 }) : null!;

// Stored times are UTC; keep CURRENT_TIMESTAMP defaults in step with that
pool?.on("connection", (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

export const db = options ? drizzle(pool, { schema, mode: "default" }) : null!;
