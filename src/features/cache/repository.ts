import type { PlatformId } from "../../domain";

export type CacheState = "fresh" | "stale" | "missing";

export interface CacheRecord<T> {
  key: string;
  platform: PlatformId | null;
  data: T;
  syncedAt: string;
  expiresAt: string;
  schemaVersion: number;
}

export type CacheLookup<T> =
  | { state: "missing"; record: null }
  | { state: "fresh" | "stale"; record: CacheRecord<T> };

export interface CacheWrite<T> {
  key: string;
  platform?: PlatformId | null;
  data: T;
  syncedAt?: string;
  ttlMs: number;
  schemaVersion: number;
}

export interface CacheRepository {
  get<T>(key: string, now?: Date): Promise<CacheLookup<T>>;
  set<T>(input: CacheWrite<T>): Promise<void>;
  remove(key: string): Promise<void>;
  removeExpired(before?: Date): Promise<number>;
}
