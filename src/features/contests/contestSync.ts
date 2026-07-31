import type { Contest, PlatformError, PlatformId } from "../../domain";
import type {
  ContestQuery,
  PlatformAdapter,
  RequestContext,
} from "../../platforms/contracts";
import type {
  ContestDayGroup,
  ContestPlatformResult,
  ContestPlatformStatus,
  ContestSyncResult,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_CONTEST_LOOKAHEAD_DAYS = 7;

function statusFromError(code: PlatformError["code"]): ContestPlatformStatus {
  if (code === "not_configured") return "not_configured";
  if (code === "unsupported") return "unsupported";
  return "failed";
}

function unknownPlatformError(
  platform: PlatformId,
  syncedAt: string,
): ContestPlatformResult {
  const error: PlatformError = {
    code: "unknown",
    platform,
    operation: "getContests",
    message: "Contest sync threw without a platform error",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return { platform, status: "failed", contests: [], error, syncedAt };
}

function mergeAndSortContests(platforms: ContestPlatformResult[]): Contest[] {
  const seen = new Set<string>();
  const merged: Contest[] = [];
  for (const result of platforms) {
    for (const contest of result.contests) {
      const key = `${contest.platform}:${contest.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(contest);
    }
  }
  merged.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return merged;
}

/**
 * Fetch contests from every platform in parallel and merge the results.
 *
 * A failure (or unexpected throw) from one platform is isolated to that
 * platform and never blocks the others or the whole aggregation.
 */
export async function syncContests(
  adapters: PlatformAdapter[],
  query: ContestQuery,
  context?: RequestContext,
): Promise<ContestSyncResult> {
  const syncedAt = new Date().toISOString();
  const outcomes = await Promise.allSettled(
    adapters.map((adapter) => adapter.getContests(query, context)),
  );

  const platforms: ContestPlatformResult[] = adapters.map((adapter, index) => {
    const outcome = outcomes[index];
    if (outcome.status === "fulfilled") {
      const result = outcome.value;
      if (result.ok) {
        return {
          platform: adapter.descriptor.id,
          status: "success",
          contests: result.value,
          error: null,
          syncedAt,
        };
      }
      return {
        platform: adapter.descriptor.id,
        status: statusFromError(result.error.code),
        contests: [],
        error: result.error,
        syncedAt,
      };
    }
    return unknownPlatformError(adapter.descriptor.id, syncedAt);
  });

  const contests = mergeAndSortContests(platforms);
  return {
    syncedAt,
    contests,
    platforms,
    hasAnySuccess: platforms.some((p) => p.status === "success"),
    hasFailure: platforms.some((p) => p.status === "failed"),
  };
}

/**
 * Group contests by their UTC calendar date, sorted ascending, ready for the
 * by-date sections of the contests page.
 */
export function groupContestsByDate(contests: Contest[]): ContestDayGroup[] {
  const buckets = new Map<string, Contest[]>();
  for (const contest of contests) {
    const date = contest.startsAt.slice(0, 10);
    const bucket = buckets.get(date);
    if (bucket) bucket.push(contest);
    else buckets.set(date, [contest]);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayContests]) => ({ date, contests: dayContests }));
}

export function lookaheadRange(
  lookaheadDays: number,
  now: Date = new Date(),
): { from: string; to: string } {
  const days =
    Number.isFinite(lookaheadDays) && lookaheadDays > 0
      ? lookaheadDays
      : DEFAULT_CONTEST_LOOKAHEAD_DAYS;
  const start = now.getTime();
  return {
    from: new Date(start).toISOString(),
    to: new Date(start + days * DAY_MS).toISOString(),
  };
}
