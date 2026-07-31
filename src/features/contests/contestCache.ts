import { PLATFORM_IDS, type Contest, type PlatformId } from "../../domain";
import type { ContestSyncResult } from "./types";

export const CONTEST_CACHE_KEY = "contest-cache-v1";

/** The subset of a sync result worth keeping for offline fallback. */
export interface CachedContestSync {
  syncedAt: string;
  contests: Contest[];
}

/** A sync result annotated with whether it came from the offline cache. */
export interface ContestSyncView extends ContestSyncResult {
  fromCache: boolean;
  /** When `fromCache` is true, the time of the last successful sync. */
  cachedSyncedAt: string | null;
}

function isPlatformId(value: unknown): value is PlatformId {
  return (
    typeof value === "string" &&
    (PLATFORM_IDS as readonly string[]).includes(value)
  );
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function normalizeContest(value: unknown): Contest | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<Contest>;
  if (typeof record.id !== "string" || record.id.length === 0) return null;
  if (!isPlatformId(record.platform)) return null;
  if (typeof record.name !== "string" || record.name.length === 0) return null;
  if (!isValidIsoDate(record.startsAt)) return null;
  if (
    typeof record.durationSeconds !== "number" ||
    !Number.isFinite(record.durationSeconds)
  ) {
    return null;
  }
  if (typeof record.url !== "string") return null;
  if (typeof record.rated !== "boolean" && record.rated !== null) return null;
  return {
    id: record.id,
    platform: record.platform,
    name: record.name,
    startsAt: record.startsAt,
    durationSeconds: record.durationSeconds,
    url: record.url,
    rated: record.rated,
  };
}

/**
 * Validates a cached payload. A corrupt cache is treated as missing — it never
 * throws and never lets malformed data reach the UI.
 */
export function normalizeCachedContestSync(
  value: unknown,
): CachedContestSync | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<CachedContestSync>;
  if (!isValidIsoDate(record.syncedAt)) return null;
  if (!Array.isArray(record.contests)) return null;
  const contests: Contest[] = [];
  for (const entry of record.contests) {
    const contest = normalizeContest(entry);
    if (!contest) return null;
    contests.push(contest);
  }
  return { syncedAt: record.syncedAt, contests };
}

export function loadContestCache(storage: Storage): CachedContestSync | null {
  const raw = storage.getItem(CONTEST_CACHE_KEY);
  if (!raw) return null;
  try {
    return normalizeCachedContestSync(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveContestCache(
  storage: Storage,
  result: ContestSyncResult,
): void {
  if (!result.hasAnySuccess) return;
  const payload: CachedContestSync = {
    syncedAt: result.syncedAt,
    contests: result.contests,
  };
  try {
    storage.setItem(CONTEST_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Quota or private-mode failures must never break the sync itself.
  }
}

/**
 * Decide what the UI should show after a sync attempt:
 * - any success → show the fresh result and persist it;
 * - total failure with a cache → show the cached contests (stale) while
 *   keeping the fresh per-platform failure details for the banner/chips;
 * - total failure without a cache → show the failed result as-is.
 *
 * `not_configured` / `unsupported` outcomes are informational: a result with
 * no successes but also no failures (e.g. everything disabled) does not fall
 * back to the cache.
 */
export function applyCacheFallback(
  result: ContestSyncResult,
  cached: CachedContestSync | null,
): ContestSyncView {
  if (result.hasAnySuccess || !result.hasFailure || cached === null) {
    return { ...result, fromCache: false, cachedSyncedAt: null };
  }
  return {
    ...result,
    contests: cached.contests,
    fromCache: true,
    cachedSyncedAt: cached.syncedAt,
  };
}
