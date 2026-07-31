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
} from "../contracts";

const BASE_URL = "https://ac.nowcoder.com";

interface RatingHistoryEntry {
  time?: string | number;
  rating?: number;
}

interface CalendarContest {
  ojName?: string;
  contestName?: string;
  name?: string;
  startTime?: number | string;
  endTime?: number | string;
  link?: string;
  contestId?: number | string;
  id?: number | string;
}

interface NowCoderEnvelope<T> {
  code?: number;
  msg?: string;
  data?: T;
}

function failure(
  operation: string,
  code: PlatformError["code"],
  message: string,
  _cause: unknown = null,
): Result<never> {
  return err({
    code,
    platform: "nowcoder",
    operation,
    message,
    retryable: false,
    status: null,
    retryAfterSeconds: null,
    cause: null,
  });
}

function notConfigured(operation: string): Result<never> {
  return failure(operation, "not_configured", "NowCoder UID is not configured");
}

async function parseEnvelope<T>(
  response: Response,
  operation: string,
): Promise<Result<T>> {
  try {
    const payload = (await response.json()) as NowCoderEnvelope<T>;
    if (payload.code !== 0 || payload.data === undefined) {
      return failure(
        operation,
        "invalid_response",
        payload.msg || `${operation} returned an invalid response`,
        payload,
      );
    }
    return ok(payload.data);
  } catch (cause) {
    return failure(
      operation,
      "invalid_response",
      `${operation} returned invalid JSON`,
      cause,
    );
  }
}

function rankLabel(rating: number | null): string | null {
  if (rating === null) return null;
  if (rating >= 2800) return "legendary grandmaster";
  if (rating >= 2400) return "grandmaster";
  if (rating >= 2100) return "master";
  if (rating >= 1800) return "expert";
  if (rating >= 1500) return "specialist";
  if (rating >= 1200) return "pupil";
  return "newbie";
}

function parseProfileHtml(
  html: string,
  expectedUid: string,
  operation: string,
): Result<{ handle: string; rating: number | null }> {
  const nameMatch = html.match(/coder-name[^>]*data-title="([^"]+)"/i);
  const handle = nameMatch?.[1]?.trim();
  if (!handle) {
    return failure(operation, "not_found", "NowCoder user was not found", html);
  }
  if (handle !== expectedUid) {
    return failure(
      operation,
      "invalid_response",
      "NowCoder profile identity did not match requested UID",
      {
        expectedUid,
        handle,
      },
    );
  }

  const statusItems = html.match(
    /<div\s+class="status-item">([\s\S]*?)<\/div>\s*<span>([^<]+)<\/span>/gi,
  );
  let rating: number | null = null;
  for (const item of statusItems ?? []) {
    const label = item.match(/<span>([^<]+)<\/span>/i)?.[1]?.trim();
    const value = item.match(/>(\d+)<\/a>/)?.[1];
    if (label === "Rating" && value) {
      rating = Number(value);
      break;
    }
  }
  return ok({ handle, rating });
}

function historyPoint(entry: RatingHistoryEntry): RatingPoint | null {
  if (typeof entry.rating !== "number" || entry.time === undefined) return null;
  const timestamp = Date.parse(String(entry.time));
  if (!Number.isFinite(timestamp)) return null;
  return {
    occurredAt: new Date(timestamp).toISOString(),
    rating: Math.round(entry.rating),
    contestId: null,
    contestName: null,
    rank: null,
  };
}

export class NowCoderAdapter implements PlatformAdapter {
  readonly descriptor = {
    id: "nowcoder" as const,
    displayName: "牛客",
    identityLabel: "UID",
    capabilities: new Set(["rating", "ratingHistory", "contests"] as const),
  };

  constructor(private readonly http: HttpClient) {}

  supports(capability: Parameters<PlatformAdapter["supports"]>[0]): boolean {
    return this.descriptor.capabilities.has(capability as never);
  }

  async getProfile(): Promise<Result<UserProfile>> {
    return failure(
      "getProfile",
      "unsupported",
      "NowCoder profile is only used internally to derive rating in V1",
    );
  }

  async getRating(
    uid: string,
    context?: RequestContext,
  ): Promise<Result<RatingSummary>> {
    if (!uid.trim()) return notConfigured("getRating");
    const operation = "getRating";
    const [profileResponse, history] = await Promise.all([
      this.http.request(
        `${BASE_URL}/acm/contest/profile/${encodeURIComponent(uid.trim())}/`,
        { platform: "nowcoder", operation, signal: context?.signal },
      ),
      this.getRatingHistory(uid, context),
    ]);
    if (!profileResponse.ok) return profileResponse;
    if (!history.ok) return history;

    const profile = parseProfileHtml(
      await profileResponse.value.text(),
      uid.trim(),
      operation,
    );
    if (!profile.ok) return profile;
    const current =
      profile.value.rating ?? history.value.at(-1)?.rating ?? null;
    const maximum = history.value.length
      ? Math.max(
          current ?? Number.NEGATIVE_INFINITY,
          ...history.value.map((point) => point.rating),
        )
      : current;
    return ok({
      identity: { platform: "nowcoder", handle: profile.value.handle },
      current,
      maximum: maximum === Number.NEGATIVE_INFINITY ? null : maximum,
      rankLabel: rankLabel(current),
      maxRankLabel: rankLabel(
        maximum === Number.NEGATIVE_INFINITY ? null : maximum,
      ),
      history: history.value,
    });
  }

  async getRatingHistory(
    uid: string,
    context?: RequestContext,
  ): Promise<Result<RatingPoint[]>> {
    if (!uid.trim()) return notConfigured("getRatingHistory");
    const operation = "getRatingHistory";
    const response = await this.http.request(
      `${BASE_URL}/acm/contest/rating-history?uid=${encodeURIComponent(uid.trim())}`,
      { platform: "nowcoder", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await parseEnvelope<unknown>(response.value, operation);
    if (!parsed.ok) return parsed;
    if (!Array.isArray(parsed.value)) {
      return failure(
        operation,
        "invalid_response",
        "NowCoder rating history must be an array",
        parsed.value,
      );
    }
    return ok(
      (parsed.value as RatingHistoryEntry[])
        .map(historyPoint)
        .filter((point): point is RatingPoint => point !== null)
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
    );
  }

  async getSubmissions(): Promise<Result<Submission[]>> {
    return failure(
      "getSubmissions",
      "unsupported",
      "NowCoder does not expose stable public submissions in V1",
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
    const month = new Date(from).toISOString().slice(0, 7);
    const response = await this.http.request(
      `${BASE_URL}/acm/calendar/contest?token=&month=${month}`,
      { platform: "nowcoder", operation, signal: context?.signal },
    );
    if (!response.ok) return response;
    const parsed = await parseEnvelope<unknown>(response.value, operation);
    if (!parsed.ok) return parsed;
    if (!Array.isArray(parsed.value)) {
      return failure(
        operation,
        "invalid_response",
        "NowCoder calendar must be an array",
        parsed.value,
      );
    }

    return ok(
      (parsed.value as CalendarContest[]).flatMap((contest) => {
        if (contest.ojName !== "NowCoder") return [];
        const startMs = Number(contest.startTime);
        const endMs = Number(contest.endTime);
        const id = contest.contestId ?? contest.id;
        const name = contest.contestName ?? contest.name;
        if (!Number.isFinite(startMs) || !id || !name) return [];
        if (startMs < from || startMs > to) return [];
        const durationSeconds =
          Number.isFinite(endMs) && endMs >= startMs
            ? Math.round((endMs - startMs) / 1000)
            : 0;
        const fallbackUrl = `${BASE_URL}/acm/contest/${id}`;
        const url = contest.link?.startsWith("https://")
          ? contest.link
          : fallbackUrl;
        return [
          {
            id: String(id),
            platform: "nowcoder" as const,
            name,
            startsAt: new Date(startMs).toISOString(),
            durationSeconds,
            url,
            rated: null,
          },
        ];
      }),
    );
  }
}
