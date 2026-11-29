import path from "path";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { db, isDatabaseConfigured } from "./db.js";
import { jurisdictions } from "../shared/schema.js";

// Resolve project root
const projectRoot = import.meta.dirname.endsWith(path.join("dist", "server"))
  ? path.resolve(import.meta.dirname, "..", "..")
  : path.resolve(import.meta.dirname, "..");

// Guyana's ten administrative regions. Reference data, so every install has them.
const REGION_NAMES = [
  "Barima-Waini",
  "Pomeroon-Supenaam",
  "Essequibo Islands-West Demerara",
  "Demerara-Mahaica",
  "Mahaica-Berbice",
  "East Berbice-Corentyne",
  "Cuyuni-Mazaruni",
  "Potaro-Siparuni",
  "Upper Takutu-Upper Essequibo",
  "Upper Demerara-Berbice",
];

async function seedRegions() {
  for (const [index, name] of REGION_NAMES.entries()) {
    const number = index + 1;
    await db
      .insert(jurisdictions)
      .values({ id: `region-${number}`, identifier: `RDC${number}`, name: `${name} (Region ${number})` })
      // Leaves an existing row untouched
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
  }
}

// Creates or updates the tables from the SQL files in migrations/, then adds
// the regions. Returns false when the database could not be prepared.
export async function prepareDatabase(): Promise<boolean> {
  if (!isDatabaseConfigured) return true;
  try {
    await migrate(db, { migrationsFolder: path.resolve(projectRoot, "migrations") });
    await seedRegions();
    console.log("Database is ready");
    return true;
  } catch (err) {
    console.error("ERROR: Could not prepare the database. Pages that need it will fail until this is fixed.", err);
    return false;
  }
}
