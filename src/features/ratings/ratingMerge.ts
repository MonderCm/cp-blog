import type { PlatformId } from "../../domain";
import type { RatingSyncResult } from "./ratingSync";

/**
 * Merge a single-platform rating re-sync into a previous aggregated result.
 * Only the re-synced platform's entry is replaced; the aggregate flags are
 * recomputed from the merged list. A failed retry never wipes the other
 * platforms' data.
 */
export function mergeRatingResync(
  previous: RatingSyncResult,
  partial: RatingSyncResult,
  platform: PlatformId,
): RatingSyncResult {
  const freshEntry = partial.platforms.find(
    (entry) => entry.platform === platform,
  );
  if (!freshEntry) return previous;

  const platforms = previous.platforms.map((entry) =>
    entry.platform === platform ? freshEntry : entry,
  );
  if (!previous.platforms.some((entry) => entry.platform === platform)) {
    platforms.push(freshEntry);
  }

  return {
    syncedAt: partial.syncedAt,
    platforms,
    hasAnySuccess: platforms.some((entry) => entry.status === "success"),
    hasFailure: platforms.some((entry) => entry.status === "failed"),
  };
}
