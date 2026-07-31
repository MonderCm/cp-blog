import type { PlatformError, PlatformId, Submission } from "../../domain";
import type {
  PlatformAdapter,
  RequestContext,
  SubmissionQuery,
} from "../../platforms/contracts";

export type SubmissionPlatformStatus =
  "success" | "failed" | "not_configured" | "unsupported";

export interface SubmissionPlatformResult {
  platform: PlatformId;
  status: SubmissionPlatformStatus;
  submissions: Submission[];
  error: PlatformError | null;
}

export interface SubmissionSyncResult {
  syncedAt: string;
  submissions: Submission[];
  platforms: SubmissionPlatformResult[];
  hasAnySuccess: boolean;
  hasFailure: boolean;
}

export interface SubmissionSyncOptions {
  /** Per-platform incremental cursor: only fetch submissions after this time. */
  since?: Partial<Record<PlatformId, string>>;
  limit?: number;
}

function statusFromError(
  code: PlatformError["code"],
): SubmissionPlatformStatus {
  if (code === "not_configured") return "not_configured";
  if (code === "unsupported") return "unsupported";
  return "failed";
}

function notConfiguredResult(platform: PlatformId): SubmissionPlatformResult {
  const error: PlatformError = {
    code: "not_configured",
    platform,
    operation: "getSubmissions",
    message: "Handle is not configured for this platform",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return { platform, status: "not_configured", submissions: [], error };
}

function unknownErrorResult(platform: PlatformId): SubmissionPlatformResult {
  const error: PlatformError = {
    code: "unknown",
    platform,
    operation: "getSubmissions",
    message: "Submission sync threw without a platform error",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return { platform, status: "failed", submissions: [], error };
}

function submissionKey(submission: Submission): string {
  return `${submission.identity.platform}:${submission.id}`;
}

function compareSubmissionsDesc(a: Submission, b: Submission): number {
  return (
    b.submittedAt.localeCompare(a.submittedAt) ||
    a.identity.platform.localeCompare(b.identity.platform) ||
    a.id.localeCompare(b.id)
  );
}

/**
 * Fetch submissions from each platform in parallel and merge them.
 *
 * A platform is only queried when it has a non-empty handle; an empty handle
 * is reported as `not_configured` without calling the adapter. A failure (or
 * an unexpected throw) from one platform is isolated to that platform and
 * never blocks the others. `options.since[platform]` and `options.limit` are
 * forwarded as the adapter's `SubmissionQuery` to support incremental sync.
 */
export async function syncSubmissions(
  adapters: PlatformAdapter[],
  handles: Partial<Record<PlatformId, string>>,
  options: SubmissionSyncOptions = {},
  context?: RequestContext,
): Promise<SubmissionSyncResult> {
  const syncedAt = new Date().toISOString();

  const outcomes = await Promise.allSettled(
    adapters.map((adapter) => {
      const platform = adapter.descriptor.id;
      const handle = (handles[platform] ?? "").trim();
      if (!handle) return Promise.resolve(null);
      const query: SubmissionQuery = {};
      const since = options.since?.[platform];
      if (since !== undefined) query.since = since;
      if (options.limit !== undefined) query.limit = options.limit;
      return adapter.getSubmissions(handle, query, context);
    }),
  );

  const platforms: SubmissionPlatformResult[] = adapters.map(
    (adapter, index) => {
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
          submissions: result.value,
          error: null,
        };
      }

      return {
        platform,
        status: statusFromError(result.error.code),
        submissions: [],
        error: result.error,
      };
    },
  );

  const submissions = platforms
    .filter((entry) => entry.status === "success")
    .flatMap((entry) => entry.submissions)
    .sort(compareSubmissionsDesc);

  return {
    syncedAt,
    submissions,
    platforms,
    hasAnySuccess: platforms.some((p) => p.status === "success"),
    hasFailure: platforms.some((p) => p.status === "failed"),
  };
}

/**
 * Merge freshly synced submissions into an existing local list.
 *
 * Records are deduplicated by `platform:id`; an incoming record replaces the
 * existing one with the same key, so a verdict can move from `pending` to a
 * final state on re-sync. The merged list is sorted by `submittedAt`
 * descending (newest first) with a stable platform/id tiebreaker.
 */
export function mergeSubmissions(
  existing: Submission[],
  incoming: Submission[],
): Submission[] {
  const byKey = new Map<string, Submission>();
  for (const submission of existing) {
    byKey.set(submissionKey(submission), submission);
  }
  for (const submission of incoming) {
    byKey.set(submissionKey(submission), submission);
  }
  return [...byKey.values()].sort(compareSubmissionsDesc);
}

/**
 * Latest `submittedAt` of a platform's submissions, used as the incremental
 * `since` cursor for the next sync. Returns null when the platform has no
 * submissions yet (the next sync should then be a full fetch).
 */
export function latestSubmittedAt(
  submissions: Submission[],
  platform: PlatformId,
): string | null {
  let latest: string | null = null;
  for (const submission of submissions) {
    if (submission.identity.platform !== platform) continue;
    if (latest === null || submission.submittedAt > latest) {
      latest = submission.submittedAt;
    }
  }
  return latest;
}
