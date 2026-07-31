import type { Submission, SubmissionVerdict } from "../../domain";

const DAY_MS = 24 * 60 * 60 * 1000;

const ALL_VERDICTS: SubmissionVerdict[] = [
  "accepted",
  "wrong_answer",
  "time_limit",
  "memory_limit",
  "runtime_error",
  "compile_error",
  "pending",
  "other",
];

export interface HeatmapDay {
  date: string;
  total: number;
  accepted: number;
}

export interface TagStat {
  tag: string;
  count: number;
}

export interface DifficultyBucket {
  from: number;
  to: number;
  count: number;
}

function problemKey(submission: Submission): string {
  return `${submission.identity.platform}:${submission.problemId}`;
}

function utcDateString(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Distinct accepted problems, deduplicated by `platform:problemId`. */
export function countAccepted(submissions: Submission[]): number {
  const solved = new Set<string>();
  for (const submission of submissions) {
    if (submission.verdict !== "accepted") continue;
    solved.add(problemKey(submission));
  }
  return solved.size;
}

/**
 * Daily submission heatmap for the last `days` UTC days (today included).
 * Days without submissions are present with zero counts; the list is in
 * ascending date order. Submissions outside the window are ignored.
 */
export function buildDailyHeatmap(
  submissions: Submission[],
  days: number,
  now: Date = new Date(),
): HeatmapDay[] {
  const span = Math.max(1, Math.floor(days));
  const todayStartMs = Math.floor(now.getTime() / DAY_MS) * DAY_MS;

  const byDate = new Map<string, HeatmapDay>();
  const result: HeatmapDay[] = [];
  for (let offset = span - 1; offset >= 0; offset -= 1) {
    const date = utcDateString(todayStartMs - offset * DAY_MS);
    const day: HeatmapDay = { date, total: 0, accepted: 0 };
    byDate.set(date, day);
    result.push(day);
  }

  for (const submission of submissions) {
    const parsed = Date.parse(submission.submittedAt);
    if (Number.isNaN(parsed)) continue;
    const day = byDate.get(utcDateString(parsed));
    if (!day) continue;
    day.total += 1;
    if (submission.verdict === "accepted") day.accepted += 1;
  }

  return result;
}

/** Count of submissions per verdict; every verdict key is present. */
export function buildVerdictBreakdown(
  submissions: Submission[],
): Record<SubmissionVerdict, number> {
  const breakdown = {} as Record<SubmissionVerdict, number>;
  for (const verdict of ALL_VERDICTS) breakdown[verdict] = 0;
  for (const submission of submissions) {
    breakdown[submission.verdict] += 1;
  }
  return breakdown;
}

function dedupeAcceptedProblems(submissions: Submission[]): Submission[] {
  const byProblem = new Map<string, Submission>();
  for (const submission of submissions) {
    if (submission.verdict !== "accepted") continue;
    const key = problemKey(submission);
    if (!byProblem.has(key)) byProblem.set(key, submission);
  }
  return [...byProblem.values()];
}

/**
 * Tag statistics over accepted problems only. A problem accepted multiple
 * times is counted once (deduplicated by `platform:problemId`). Sorted by
 * count descending, then tag ascending; limited to `top` entries.
 */
export function buildTagStats(submissions: Submission[], top = 10): TagStat[] {
  const counts = new Map<string, number>();
  for (const solved of dedupeAcceptedProblems(submissions)) {
    for (const tag of solved.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, Math.max(0, top));
}

/**
 * Difficulty distribution of accepted problems (deduplicated). Problems with
 * a null difficulty are excluded. Buckets are `[from, from + bucketSize)` in
 * ascending order; empty buckets between occupied ones are omitted.
 */
export function buildDifficultyBuckets(
  submissions: Submission[],
  bucketSize = 400,
): DifficultyBucket[] {
  const size = bucketSize > 0 ? bucketSize : 400;
  const counts = new Map<number, number>();
  for (const solved of dedupeAcceptedProblems(submissions)) {
    if (solved.difficulty === null) continue;
    const from = Math.floor(solved.difficulty / size) * size;
    counts.set(from, (counts.get(from) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([from, count]) => ({ from, to: from + size, count }))
    .sort((a, b) => a.from - b.from);
}
