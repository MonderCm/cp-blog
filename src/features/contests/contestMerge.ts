import type { Contest, PlatformId } from "../../domain";
import type { ContestPlatformResult, ContestSyncResult } from "./types";

function sortContests(contests: Contest[]): Contest[] {
  return [...contests].sort(
    (a, b) =>
      a.startsAt.localeCompare(b.startsAt) ||
      a.platform.localeCompare(b.platform) ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Merge a single-platform re-sync into a previous aggregated result.
 *
 * Only the re-synced platform's entry and contests are replaced:
 * - on success the platform's contests are swapped for the fresh ones;
 * - on failure the platform keeps NO fresh contests, but the other platforms'
 *   data is untouched — a failed retry never wipes unrelated results.
 *
 * The aggregate flags are recomputed from the merged platform list.
 */
export function mergePlatformResync(
  previous: ContestSyncResult,
  partial: ContestSyncResult,
  platform: PlatformId,
): ContestSyncResult {
  const freshEntry: ContestPlatformResult | undefined = partial.platforms.find(
    (entry) => entry.platform === platform,
  );
  if (!freshEntry) return previous;

  const platforms = previous.platforms.map((entry) =>
    entry.platform === platform ? freshEntry : entry,
  );
  if (!previous.platforms.some((entry) => entry.platform === platform)) {
    platforms.push(freshEntry);
  }

  const keptContests = previous.contests.filter(
    (contest) => contest.platform !== platform,
  );
  const contests =
    freshEntry.status === "success"
      ? sortContests([...keptContests, ...freshEntry.contests])
      : previous.contests;

  return {
    syncedAt: partial.syncedAt,
    contests,
    platforms,
    hasAnySuccess: platforms.some((entry) => entry.status === "success"),
    hasFailure: platforms.some((entry) => entry.status === "failed"),
  };
}
