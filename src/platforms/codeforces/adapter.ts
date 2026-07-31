import type {
  Contest,
  PlatformError,
  RatingPoint,
  RatingSummary,
  Result,
  Submission,
  UserProfile,
} from "../../domain";
import { err, ok } from "../../domain";
import type { HttpClient } from "../../infrastructure/http/client";
import type {
  ContestQuery,
  PlatformAdapter,
  RequestContext,
  SubmissionQuery,
} from "../contracts";

const API_BASE = "https://codeforces.com/api";
const WEB_BASE = "https://codeforces.com";

interface CfEnvelope<T> {
  status?: string;
  comment?: string;
  result?: T;
}

interface CfUser {
  handle?: string;
  rating?: number;
  rank?: string;
  maxRating?: number;
  maxRank?: string;
  avatar?: string;
  titlePhoto?: string;
}

interface CfRatingUpdate {
  contestId?: number;
  contestName?: string;
  rank?: number;
  ratingUpdateTimeSeconds?: number;
  newRating?: number;
}

interface CfSubmission {
  id?: number;
  contestId?: number;
  creationTimeSeconds?: number;
  verdict?: string;
  programmingLanguage?: string;
  problem?: {
    contestId?: number;
    index?: string;
    name?: string;
    rating?: number;
    tags?: string[];
  };
}

interface CfContest {
  id?: number;
  name?: string;
  phase?: string;
  startTimeSeconds?: number;
  durationSeconds?: number;
}

function invalid(
  operation: string,
  message: string,
  _cause: unknown,
): Result<never> {
  const error: PlatformError = {
    code: "invalid_response",
    platform: "codeforces",
    operation,
    message,
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
  return err(error);
}

function notConfigured(operation: string): Result<never> {
  return err({
    code: "not_configured",
    platform: "codeforces",
    operation,
    message: "Codeforces handle is not configured",
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  });
}

function normalizeUrl(value: string | undefined): string | null {
  if (!value) return null;
  return value.startsWith("//") ? `https:${value}` : value;
}

async function json<T>(
  response: Response,
  operation: string,
): Promise<Result<T>> {
  try {
    const payload = (await response.json()) as CfEnvelope<T>;
    if (payload.status !== "OK" || payload.result === undefined) {
      return invalid(
        operation,
        payload.comment || `${operation} response was invalid`,
        payload,
      );
    }
    return ok(payload.result);
  } catch (cause) {
    return invalid(
      operation,
      `${operation} response was not valid JSON`,
      cause,
    );
  }
}

function ratingPoint(update: CfRatingUpdate): RatingPoint | null {
  if (
    typeof update.ratingUpdateTimeSeconds !== "number" ||
    typeof update.newRating !== "number"
  ) {
    return null;
  }
  return {
    occurredAt: new Date(update.ratingUpdateTimeSeconds * 1000).toISOString(),
    rating: update.newRating,
    contestId:
      typeof update.contestId === "number" ? String(update.contestId) : null,
    contestName: update.contestName ?? null,
    rank: typeof update.rank === "number" ? update.rank : null,
  };
}

function verdict(value: string | undefined): Submission["verdict"] {
  const map: Record<string, Submission["verdict"]> = {
    OK: "accepted",
    WRONG_ANSWER: "wrong_answer",
    TIME_LIMIT_EXCEEDED: "time_limit",
    MEMORY_LIMIT_EXCEEDED: "memory_limit",
    RUNTIME_ERROR: "runtime_error",
    COMPILATION_ERROR: "compile_error",
    TESTING: "pending",
  };
  return value ? (map[value] ?? "other") : "other";
}

export class CodeforcesAdapter implements PlatformAdapter {
  readonly descriptor = {
    id: "codeforces" as const,
    displayName: "Codeforces",
    identityLabel: "Handle",
    capabilities: new Set([
      "profile",
      "rating",
      "ratingHistory",
      "submissions",
      "contests",
    ] as const),
  };

  constructor(private readonly http: HttpClient) {}

  supports(capability: Parameters<PlatformAdapter["supports"]>[0]): boolean {
    return this.descriptor.capabilities.has(capability);
  }

  async getProfile(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<UserProfile>> {
    if (!handle.trim()) return notConfigured("getProfile");
    const operation = "getProfile";
    const response = await this.http.request(
      `${API_BASE}/user.info?handles=${encodeURIComponent(handle.trim())}`,
      { platform: "codeforces", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await json<CfUser[]>(response.value, operation);
    if (!parsed.ok) return parsed;
    const user = parsed.value[0];
    if (!user?.handle)
      return invalid(operation, "Codeforces user was missing", parsed.value);
    return ok({
      identity: { platform: "codeforces", handle: user.handle },
      displayName: user.handle,
      profileUrl: `${WEB_BASE}/profile/${encodeURIComponent(user.handle)}`,
      avatarUrl: normalizeUrl(user.titlePhoto || user.avatar),
    });
  }

  async getRating(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingSummary>> {
    if (!handle.trim()) return notConfigured("getRating");
    const [profile, history] = await Promise.all([
      this.userInfo(handle, context, "getRating"),
      this.getRatingHistory(handle, context),
    ]);
    if (!profile.ok) return profile;
    if (!history.ok) return history;
    const user = profile.value;
    return ok({
      identity: { platform: "codeforces", handle: user.handle! },
      current: typeof user.rating === "number" ? user.rating : null,
      maximum: typeof user.maxRating === "number" ? user.maxRating : null,
      rankLabel: user.rank ?? null,
      maxRankLabel: user.maxRank ?? null,
      history: history.value,
    });
  }

  async getRatingHistory(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingPoint[]>> {
    if (!handle.trim()) return notConfigured("getRatingHistory");
    const operation = "getRatingHistory";
    const response = await this.http.request(
      `${API_BASE}/user.rating?handle=${encodeURIComponent(handle.trim())}`,
      { platform: "codeforces", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await json<CfRatingUpdate[]>(response.value, operation);
    if (!parsed.ok) return parsed;
    return ok(
      parsed.value
        .map(ratingPoint)
        .filter((point): point is RatingPoint => point !== null),
    );
  }

  async getSubmissions(
    handle: string,
    query: SubmissionQuery = {},
    context?: RequestContext,
  ): Promise<Result<Submission[]>> {
    if (!handle.trim()) return notConfigured("getSubmissions");
    const operation = "getSubmissions";
    const limit = Math.min(Math.max(query.limit ?? 1000, 1), 10_000);
    const response = await this.http.request(
      `${API_BASE}/user.status?handle=${encodeURIComponent(handle.trim())}&from=1&count=${limit}`,
      { platform: "codeforces", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await json<CfSubmission[]>(response.value, operation);
    if (!parsed.ok) return parsed;
    const since = query.since
      ? Date.parse(query.since)
      : Number.NEGATIVE_INFINITY;
    return ok(
      parsed.value.flatMap((submission) => {
        const problem = submission.problem;
        if (
          typeof submission.id !== "number" ||
          typeof submission.creationTimeSeconds !== "number" ||
          !problem?.index ||
          !problem.name
        ) {
          return [];
        }
        const submittedAt = new Date(
          submission.creationTimeSeconds * 1000,
        ).toISOString();
        if (Date.parse(submittedAt) < since) return [];
        const contestId = problem.contestId ?? submission.contestId;
        const problemId = `${contestId ?? "unknown"}-${problem.index}`;
        return [
          {
            id: String(submission.id),
            identity: {
              platform: "codeforces" as const,
              handle: handle.trim(),
            },
            problemId,
            problemName: problem.name,
            problemUrl: contestId
              ? `${WEB_BASE}/contest/${contestId}/problem/${problem.index}`
              : `${WEB_BASE}/problemset`,
            contestId: contestId ? String(contestId) : null,
            submittedAt,
            verdict: verdict(submission.verdict),
            rawVerdict: submission.verdict ?? "UNKNOWN",
            language: submission.programmingLanguage ?? "",
            score: null,
            difficulty:
              typeof problem.rating === "number" ? problem.rating : null,
            tags: Array.isArray(problem.tags) ? problem.tags : [],
          },
        ];
      }),
    );
  }

  async getContests(
    query: ContestQuery,
    context?: RequestContext,
  ): Promise<Result<Contest[]>> {
    const operation = "getContests";
    const response = await this.http.request(
      `${API_BASE}/contest.list?gym=false`,
      {
        platform: "codeforces",
        operation,
        signal: context?.signal,
      },
    );
    if (!response.ok) return response;
    const parsed = await json<CfContest[]>(response.value, operation);
    if (!parsed.ok) return parsed;
    const from = Date.parse(query.from);
    const to = Date.parse(query.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) {
      return invalid(operation, "Contest date range was invalid", query);
    }
    return ok(
      parsed.value.flatMap((contest) => {
        if (
          contest.phase !== "BEFORE" ||
          typeof contest.id !== "number" ||
          !contest.name ||
          typeof contest.startTimeSeconds !== "number" ||
          typeof contest.durationSeconds !== "number"
        ) {
          return [];
        }
        const startsAt = new Date(
          contest.startTimeSeconds * 1000,
        ).toISOString();
        const startMs = Date.parse(startsAt);
        if (startMs < from || startMs > to) return [];
        return [
          {
            id: String(contest.id),
            platform: "codeforces" as const,
            name: contest.name,
            startsAt,
            durationSeconds: contest.durationSeconds,
            url: `${WEB_BASE}/contests/${contest.id}`,
            rated: null,
          },
        ];
      }),
    );
  }

  private async userInfo(
    handle: string,
    context: RequestContext | undefined,
    operation: string,
  ): Promise<Result<CfUser>> {
    const response = await this.http.request(
      `${API_BASE}/user.info?handles=${encodeURIComponent(handle.trim())}`,
      { platform: "codeforces", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await json<CfUser[]>(response.value, operation);
    if (!parsed.ok) return parsed;
    const user = parsed.value[0];
    return user?.handle
      ? ok(user)
      : invalid(operation, "Codeforces user was missing", parsed.value);
  }
}
