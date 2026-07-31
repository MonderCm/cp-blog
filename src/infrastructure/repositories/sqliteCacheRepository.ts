import type {
  CacheLookup,
  CacheRecord,
  CacheRepository,
  CacheWrite,
} from "../../features/cache/repository";
import type { DatabasePort } from "../database/port";

interface CacheRow {
  cache_key: string;
  platform: CacheRecord<unknown>["platform"];
  payload_json: string;
  synced_at: string;
  expires_at: string;
  schema_version: number;
}

export class SqliteCacheRepository implements CacheRepository {
  constructor(private readonly database: DatabasePort) {}

  async get<T>(key: string, now = new Date()): Promise<CacheLookup<T>> {
    const rows = await this.database.select<CacheRow>(
      `SELECT cache_key, platform, payload_json, synced_at, expires_at, schema_version
       FROM cache_entries WHERE cache_key = $1 LIMIT 1`,
      [key],
    );
    const row = rows[0];
    if (!row) return { state: "missing", record: null };

    let data: T;
    try {
      data = JSON.parse(row.payload_json) as T;
    } catch {
      return { state: "missing", record: null };
    }

    const record: CacheRecord<T> = {
      key: row.cache_key,
      platform: row.platform,
      data,
      syncedAt: row.synced_at,
      expiresAt: row.expires_at,
      schemaVersion: row.schema_version,
    };
    return {
      state: Date.parse(row.expires_at) > now.getTime() ? "fresh" : "stale",
      record,
    };
  }

  async set<T>({
    key,
    platform = null,
    data,
    syncedAt = new Date().toISOString(),
    ttlMs,
    schemaVersion,
  }: CacheWrite<T>): Promise<void> {
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new Error("Cache ttlMs must be a positive finite number");
    }
    if (!Number.isInteger(schemaVersion) || schemaVersion <= 0) {
      throw new Error("Cache schemaVersion must be a positive integer");
    }

    const expiresAt = new Date(Date.parse(syncedAt) + ttlMs).toISOString();
    await this.database.execute(
      `INSERT INTO cache_entries (
         cache_key, platform, payload_json, synced_at, expires_at, schema_version
       ) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT(cache_key) DO UPDATE SET
         platform = excluded.platform,
         payload_json = excluded.payload_json,
         synced_at = excluded.synced_at,
         expires_at = excluded.expires_at,
         schema_version = excluded.schema_version`,
      [key, platform, JSON.stringify(data), syncedAt, expiresAt, schemaVersion],
    );
  }

  async remove(key: string): Promise<void> {
    await this.database.execute(
      "DELETE FROM cache_entries WHERE cache_key = $1",
      [key],
    );
  }

  async removeExpired(before = new Date()): Promise<number> {
    const result = await this.database.execute(
      "DELETE FROM cache_entries WHERE expires_at < $1",
      [before.toISOString()],
    );
    return result.rowsAffected;
  }
}
