import type { PlatformError, PlatformId, RatingSummary } from "../../domain";
import type {
  PlatformAdapter,
  RequestContext,
} from "../../platforms/contracts";

export type RatingPlatformStatus =
  "success" | "failed" | "not_configured" | "unsupported";

export interface RatingPlatformResult {
  platform: PlatformId;
  status: RatingPlatformStatus;
  rating: RatingSummary | null;
  error: PlatformError | null;
}

export interface RatingSyncResult {
  syncedAt: string;
  platforms: RatingPlatformResult[];
  hasAnySuccess: boolean;
  hasFailure: boolean;
}

function statusFromError(code: PlatformError["code"]): RatingPlatformStatus {
  if (code === "not_configured") return "not_configured";
  if (code === "unsupported") return "unsupported";
  return "failed";
}

function notConfiguredResult(platform: PlatformId): RatingPlatformResult {
  const error: PlatformError = {
    code: "not_configured",
    platform,
    operation: "getRating",
    message: "Handle is not configured for this platform",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return { platform, status: "not_configured", rating: null, error };
}

function unknownErrorResult(platform: PlatformId): RatingPlatformResult {
  const error: PlatformError = {
    code: "unknown",
    platform,
    operation: "getRating",
    message: "Rating sync threw without a platform error",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return { platform, status: "failed", rating: null, error };
}

/**
 * Fetch rating summaries from each platform in parallel and merge them.
 *
 * A platform is only queried when it has a non-empty handle; an empty handle is
 * reported as `not_configured` without calling the adapter. A failure (or an
 * unexpected throw) from one platform is isolated to that platform and never
 * blocks the others or the whole aggregation.
 */
export async function syncRatings(
  adapters: PlatformAdapter[],
  handles: Partial<Record<PlatformId, string>>,
  context?: RequestContext,
): Promise<RatingSyncResult> {
  const syncedAt = new Date().toISOString();

  const outcomes = await Promise.allSettled(
    adapters.map((adapter) => {
      const handle = (handles[adapter.descriptor.id] ?? "").trim();
      if (!handle) return Promise.resolve(null);
      return adapter.getRating(handle, context);
    }),
  );

  const platforms: RatingPlatformResult[] = adapters.map((adapter, index) => {
    const platform = adapter.descriptor.id;
    const outcome = outcomes[index];

    if (outcome.status === "rejected") {
      return unknownErrorResult(platform);
    }

    const result = outcome.value;
    if (result === null) {
      return notConfiguredResult(platform);
    }

    if (result.ok) {
      return {
        platform,
        status: "success",
        rating: result.value,
        error: null,
      };
    }

    return {
      platform,
      status: statusFromError(result.error.code),
      rating: null,
      error: result.error,
    };
  });

  return {
    syncedAt,
    platforms,
    hasAnySuccess: platforms.some((p) => p.status === "success"),
    hasFailure: platforms.some((p) => p.status === "failed"),
  };
}
