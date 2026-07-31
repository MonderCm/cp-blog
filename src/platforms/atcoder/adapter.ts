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

const ATCODER = "https://atcoder.jp";
const KENKOOOO = "https://kenkoooo.com/atcoder";

interface HistoryEntry {
  ContestName?: string;
  ContestNameEn?: string;
  ContestScreenName?: string;
  EndTime?: string;
  IsRated?: boolean;
  NewRating?: number;
}

interface RawSubmission {
  id?: number;
  epoch_second?: number;
  problem_id?: string;
  contest_id?: string;
  language?: string;
  point?: number;
  result?: string;
}

interface RawProblem {
  id?: string;
  title?: string;
  name?: string;
}

function failure(
  operation: string,
  code: PlatformError["code"],
  message: string,
  _cause: unknown = null,
): Result<never> {
  return err({
    code,
    platform: "atcoder",
    operation,
    message,
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  });
}

async function parseJson<T>(
  response: Response,
  operation: string,
): Promise<Result<T>> {
  try {
    return ok((await response.json()) as T);
  } catch (cause) {
    return failure(
      operation,
      "invalid_response",
      `${operation} returned invalid JSON`,
      cause,
    );
  }
}

function rankLabel(rating: number): string {
  if (rating >= 2800) return "红色段位";
  if (rating >= 2400) return "橙色段位";
  if (rating >= 2000) return "黄色段位";
  if (rating >= 1600) return "蓝色段位";
  if (rating >= 1200) return "水色段位";
  if (rating >= 800) return "绿色段位";
  if (rating >= 400) return "茶色段位";
  return "灰色段位";
}

function contestId(entry: HistoryEntry): string | null {
  return entry.ContestScreenName?.replace(".contest.atcoder.jp", "") || null;
}

function historyPoint(entry: HistoryEntry): RatingPoint | null {
  if (!entry.IsRated || typeof entry.NewRating !== "number" || !entry.EndTime)
    return null;
  const timestamp = Date.parse(entry.EndTime);
  if (!Number.isFinite(timestamp)) return null;
  return {
    occurredAt: new Date(timestamp).toISOString(),
    rating: entry.NewRating,
    contestId: contestId(entry),
    contestName: entry.ContestNameEn || entry.ContestName || null,
    rank: null,
  };
}

function verdict(value: string | undefined): Submission["verdict"] {
  const map: Record<string, Submission["verdict"]> = {
    AC: "accepted",
    WA: "wrong_answer",
    TLE: "time_limit",
    MLE: "memory_limit",
    RE: "runtime_error",
    CE: "compile_error",
    WJ: "pending",
  };
  return value ? (map[value] ?? "other") : "other";
}

export class AtCoderAdapter implements PlatformAdapter {
  readonly descriptor = {
    id: "atcoder" as const,
    displayName: "AtCoder",
    identityLabel: "Handle",
    capabilities: new Set([
      "rating",
      "ratingHistory",
      "submissions",
      "contests",
    ] as const),
  };

  constructor(private readonly http: HttpClient) {}

  supports(capability: Parameters<PlatformAdapter["supports"]>[0]): boolean {
    return this.descriptor.capabilities.has(capability as never);
  }

  async getProfile(): Promise<Result<UserProfile>> {
    return failure(
      "getProfile",
      "unsupported",
      "AtCoder profile is not supported in V1",
    );
  }

  async getRating(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingSummary>> {
    if (!handle.trim())
      return failure(
        "getRating",
        "not_configured",
        "AtCoder handle is not configured",
      );
    const history = await this.getRatingHistory(handle, context);
    if (!history.ok) return history;
    const ratings = history.value.map((point) => point.rating);
    const current = ratings.at(-1) ?? null;
    const maximum = ratings.length > 0 ? Math.max(...ratings) : null;
    return ok({
      identity: { platform: "atcoder", handle: handle.trim() },
      current,
      maximum,
      rankLabel: current === null ? null : rankLabel(current),
      maxRankLabel: maximum === null ? null : rankLabel(maximum),
      history: history.value,
    });
  }

  async getRatingHistory(
    handle: string,
    context?: RequestContext,
  ): Promise<Result<RatingPoint[]>> {
    if (!handle.trim())
      return failure(
        "getRatingHistory",
        "not_configured",
        "AtCoder handle is not configured",
      );
    const operation = "getRatingHistory";
    const response = await this.http.request(
      `${ATCODER}/users/${encodeURIComponent(handle.trim())}/history/json`,
      { platform: "atcoder", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await parseJson<unknown>(response.value, operation);
    if (!parsed.ok) return parsed;
    if (!Array.isArray(parsed.value)) {
      return failure(
        operation,
        "invalid_response",
        "AtCoder history must be an array",
        parsed.value,
      );
    }
    return ok(
      (parsed.value as HistoryEntry[])
        .map(historyPoint)
        .filter((point): point is RatingPoint => point !== null)
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
    );
  }

  async getSubmissions(
    handle: string,
    query: SubmissionQuery = {},
    context?: RequestContext,
  ): Promise<Result<Submission[]>> {
    if (!handle.trim())
      return failure(
        "getSubmissions",
        "not_configured",
        "AtCoder handle is not configured",
      );
    const operation = "getSubmissions";
    const fromSecond = query.since
      ? Math.max(0, Math.floor(Date.parse(query.since) / 1000))
      : 0;
    const [submissionResponse, problemResponse] = await Promise.all([
      this.http.request(
        `${KENKOOOO}/atcoder-api/v3/user/submissions?user=${encodeURIComponent(handle.trim())}&from_second=${fromSecond}`,
        { platform: "atcoder", operation, signal: context?.signal },
      ),
      this.http.request(`${KENKOOOO}/resources/problems.json`, {
        platform: "atcoder",
        operation: "getProblemNames",
        signal: context?.signal,
      }),
    ]);
    if (!submissionResponse.ok) return submissionResponse;
    if (!problemResponse.ok) return problemResponse;
    const submissions = await parseJson<unknown>(
      submissionResponse.value,
      operation,
    );
    const problems = await parseJson<unknown>(
      problemResponse.value,
      "getProblemNames",
    );
    if (!submissions.ok) return submissions;
    if (!problems.ok) return problems;
    if (!Array.isArray(submissions.value) || !Array.isArray(problems.value)) {
      return failure(
        operation,
        "invalid_response",
        "AtCoder Problems response must be arrays",
      );
    }
    const names = new Map(
      (problems.value as RawProblem[])
        .filter((problem) => problem.id)
        .map((problem) => [
          problem.id!,
          problem.title || problem.name || problem.id!,
        ]),
    );
    const limit = Math.min(Math.max(query.limit ?? 10_000, 1), 10_000);
    return ok(
      (submissions.value as RawSubmission[])
        .flatMap((submission) => {
          if (
            typeof submission.id !== "number" ||
            typeof submission.epoch_second !== "number" ||
            !submission.problem_id ||
            !submission.contest_id
          ) {
            return [];
          }
          return [
            {
              id: String(submission.id),
              identity: { platform: "atcoder" as const, handle: handle.trim() },
              problemId: submission.problem_id,
              problemName:
                names.get(submission.problem_id) || submission.problem_id,
              problemUrl: `${ATCODER}/contests/${submission.contest_id}/tasks/${submission.problem_id}`,
              contestId: submission.contest_id,
              submittedAt: new Date(
                submission.epoch_second * 1000,
              ).toISOString(),
              verdict: verdict(submission.result),
              rawVerdict: submission.result ?? "UNKNOWN",
              language: submission.language ?? "",
              score:
                typeof submission.point === "number"
                  ? Math.round(submission.point)
                  : null,
              difficulty: null,
              tags: [],
            },
          ];
        })
        .slice(-limit),
    );
  }

  async getContests(
    query: ContestQuery,
    context?: RequestContext,
  ): Promise<Result<Contest[]>> {
    const operation = "getContests";
    const from = Date.parse(query.from);
    const to = Date.parse(query.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) {
      return failure(
        operation,
        "invalid_response",
        "Contest date range was invalid",
        query,
      );
    }
    const response = await this.http.request(`${ATCODER}/contests/`, {
      platform: "atcoder",
      operation,
      signal: context?.signal,
    });
    if (!response.ok) return response;
    const html = await response.value.text();
    const contests: Contest[] = [];
    const regex =
      /<tr[^>]*>[\s\S]*?<time[^>]*>(.*?)<\/time>[\s\S]*?<a href="(\/contests\/([^"]+))">(.*?)<\/a>[\s\S]*?<td[^>]*>(\d+):(\d+)<\/td>/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const timestamp = Date.parse(match[1]);
      if (!Number.isFinite(timestamp) || timestamp < from || timestamp > to)
        continue;
      contests.push({
        id: match[3],
        platform: "atcoder",
        name: match[4].replace(/<[^>]+>/g, "").trim(),
        startsAt: new Date(timestamp).toISOString(),
        durationSeconds: Number(match[5]) * 3600 + Number(match[6]) * 60,
        url: `${ATCODER}${match[2]}`,
        rated: null,
      });
    }
    return ok(contests);
  }
}
