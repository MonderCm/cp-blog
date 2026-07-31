import type { PlatformId, Submission, SubmissionVerdict } from "../../domain";

export const SUBMISSION_CACHE_KEY = "cp-blog:submissions:v1";

const PLATFORMS: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];

const VERDICTS: SubmissionVerdict[] = [
  "accepted",
  "wrong_answer",
  "time_limit",
  "memory_limit",
  "runtime_error",
  "compile_error",
  "pending",
  "other",
];

export interface SubmissionCache {
  submissions: Submission[];
  /** Per-platform `since` cursor for the next incremental sync. */
  cursors: Partial<Record<PlatformId, string>>;
  updatedAt: string;
}

function isPlatformId(value: unknown): value is PlatformId {
  return typeof value === "string" && PLATFORMS.includes(value as PlatformId);
}

function isVerdict(value: unknown): value is SubmissionVerdict {
  return (
    typeof value === "string" && VERDICTS.includes(value as SubmissionVerdict)
  );
}

function normalizeSubmission(raw: unknown): Submission | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const identity = record["identity"];
  if (!identity || typeof identity !== "object") return null;
  const identityRecord = identity as Record<string, unknown>;

  if (typeof record["id"] !== "string" || record["id"] === "") return null;
  if (!isPlatformId(identityRecord["platform"])) return null;
  if (typeof identityRecord["handle"] !== "string") return null;
  if (typeof record["problemId"] !== "string") return null;
  if (typeof record["submittedAt"] !== "string") return null;
  if (Number.isNaN(Date.parse(record["submittedAt"]))) return null;
  if (!isVerdict(record["verdict"])) return null;

  return {
    id: record["id"],
    identity: {
      platform: identityRecord["platform"],
      handle: identityRecord["handle"],
    },
    problemId: record["problemId"],
    problemName:
      typeof record["problemName"] === "string" ? record["problemName"] : "",
    problemUrl:
      typeof record["problemUrl"] === "string" ? record["problemUrl"] : "",
    contestId:
      typeof record["contestId"] === "string" ? record["contestId"] : null,
    submittedAt: record["submittedAt"],
    verdict: record["verdict"],
    rawVerdict:
      typeof record["rawVerdict"] === "string" ? record["rawVerdict"] : "",
    language: typeof record["language"] === "string" ? record["language"] : "",
    score: typeof record["score"] === "number" ? record["score"] : null,
    difficulty:
      typeof record["difficulty"] === "number" ? record["difficulty"] : null,
    tags: Array.isArray(record["tags"])
      ? record["tags"].filter((tag): tag is string => typeof tag === "string")
      : [],
  };
}

function normalizeCursors(raw: unknown): Partial<Record<PlatformId, string>> {
  const cursors: Partial<Record<PlatformId, string>> = {};
  if (!raw || typeof raw !== "object") return cursors;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isPlatformId(key)) continue;
    if (typeof value !== "string" || Number.isNaN(Date.parse(value))) continue;
    cursors[key] = value;
  }
  return cursors;
}

/**
 * Parse a cached submission payload. Corrupted payloads yield null; corrupted
 * individual records or cursors are dropped instead of failing the whole
 * cache.
 */
export function normalizeSubmissionCache(raw: unknown): SubmissionCache | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (record["version"] !== 1) return null;
  if (!Array.isArray(record["submissions"])) return null;
  if (typeof record["updatedAt"] !== "string") return null;

  const submissions: Submission[] = [];
  for (const entry of record["submissions"]) {
    const normalized = normalizeSubmission(entry);
    if (normalized) submissions.push(normalized);
  }

  return {
    submissions,
    cursors: normalizeCursors(record["cursors"]),
    updatedAt: record["updatedAt"],
  };
}

/** Load the submission cache; any corruption behaves as a cache miss. */
export function loadSubmissionCache(storage: Storage): SubmissionCache | null {
  try {
    const raw = storage.getItem(SUBMISSION_CACHE_KEY);
    if (raw === null) return null;
    return normalizeSubmissionCache(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Persist the merged submission list and incremental cursors. Write failures
 * (quota, private mode) are ignored — the cache is an optimization, never a
 * correctness requirement.
 */
export function saveSubmissionCache(
  storage: Storage,
  cache: SubmissionCache,
): void {
  try {
    storage.setItem(
      SUBMISSION_CACHE_KEY,
      JSON.stringify({
        version: 1,
        submissions: cache.submissions,
        cursors: cache.cursors,
        updatedAt: cache.updatedAt,
      }),
    );
  } catch {
    // Ignore storage write failures.
  }
}
