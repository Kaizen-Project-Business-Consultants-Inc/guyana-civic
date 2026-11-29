import { and, asc, eq } from "drizzle-orm";
import { db, isDatabaseConfigured } from "./db.js";
import { pmRecords } from "../shared/schema.js";

// A named collection of records keyed by id. With a database configured the
// records live in MySQL (one JSON document per row), so they survive restarts
// and are shared by every server process. Without one they are held in memory.
export interface RecordStore<T> {
  get(id: string): Promise<T | undefined>;
  /** Every record, oldest first */
  values(): Promise<T[]>;
  set(id: string, value: T): Promise<void>;
  /** Resolves to false when there was nothing to delete */
  delete(id: string): Promise<boolean>;
}

class MemoryRecordStore<T> implements RecordStore<T> {
  private records = new Map<string, T>();

  async get(id: string) {
    return this.records.get(id);
  }
  async values() {
    return Array.from(this.records.values());
  }
  async set(id: string, value: T) {
    this.records.set(id, value);
  }
  async delete(id: string) {
    return this.records.delete(id);
  }
}

class DatabaseRecordStore<T> implements RecordStore<T> {
  constructor(private collection: string) {}

  private where(id: string) {
    return and(eq(pmRecords.collection, this.collection), eq(pmRecords.id, id));
  }

  async get(id: string) {
    const [row] = await db.select({ data: pmRecords.data }).from(pmRecords).where(this.where(id));
    return row ? (JSON.parse(row.data) as T) : undefined;
  }

  async values() {
    const rows = await db
      .select({ data: pmRecords.data })
      .from(pmRecords)
      .where(eq(pmRecords.collection, this.collection))
      .orderBy(asc(pmRecords.seq));
    return rows.map((row) => JSON.parse(row.data) as T);
  }

  async set(id: string, value: T) {
    const data = JSON.stringify(value);
    await db
      .insert(pmRecords)
      .values({ collection: this.collection, id, data })
      .onDuplicateKeyUpdate({ set: { data } });
  }

  async delete(id: string) {
    const [result] = await db.delete(pmRecords).where(this.where(id));
    return result.affectedRows > 0;
  }
}

export function recordStore<T>(collection: string): RecordStore<T> {
  return isDatabaseConfigured ? new DatabaseRecordStore<T>(collection) : new MemoryRecordStore<T>();
}
