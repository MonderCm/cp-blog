import type { PlatformId, Submission, SubmissionVerdict } from "../../domain";

import { formatShanghaiDate } from "../../lib/date-time";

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

export interface HeatmapProblem {
  id: string;
  platform: PlatformId;
  name: string;
  url: string | null;
  score: number | null;
}

/**
 * AC 提交按上海时区日期分组，同日同题去重（platform:problemId），首次出现者提供
 * name/url/score;score 缺失时回退题目难度分,便于展示。
 */
export function buildDailyProblemMap(
  submissions: Submission[],
): Record<string, HeatmapProblem[]> {
  const byDate: Record<string, HeatmapProblem[]> = {};
  const seen = new Set<string>();
  for (const submission of submissions) {
    if (submission.verdict !== "accepted") continue;
    const parsed = Date.parse(submission.submittedAt);
    if (Number.isNaN(parsed)) continue;
    const date = formatShanghaiDate(new Date(parsed));
    const key = problemKey(submission);
    const dayKey = `${date}|${key}`;
    if (seen.has(dayKey)) continue;
    seen.add(dayKey);
    (byDate[date] ??= []).push({
      id: key,
      platform: submission.identity.platform,
      name: submission.problemName ?? submission.problemId,
      url: submission.problemUrl ?? null,
      score: submission.score ?? submission.difficulty,
    });
  }
  return byDate;
}

/** 按题去重的判定分布：每题只计最新一次提交的判定（按 submittedAt，平局取后出现者）。 */
export function buildProblemVerdictBreakdown(
  submissions: Submission[],
): Record<SubmissionVerdict, number> {
  const latest = new Map<string, { at: number; verdict: SubmissionVerdict }>();
  for (const submission of submissions) {
    const parsed = Date.parse(submission.submittedAt);
    const at = Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
    const key = problemKey(submission);
    const current = latest.get(key);
    if (!current || at >= current.at) {
      latest.set(key, { at, verdict: submission.verdict });
    }
  }
  const breakdown = {} as Record<SubmissionVerdict, number>;
  for (const verdict of ALL_VERDICTS) breakdown[verdict] = 0;
  for (const { verdict } of latest.values()) breakdown[verdict] += 1;
  return breakdown;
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

export interface DifficultyBucketStat {
  bucket: number;
  solved: number;
  attempted: number;
}

/**
 * 按题去重的难度做题统计：每题难度取其提交中首个非空值（全空或 <=0 则跳
 * 过该题），任一提交 AC 计入 solved，否则计入 attempted。桶为
 * `floor(difficulty / 100) * 100`，从最小桶到最大桶按步长 100 连续输出
 * （空桶补零）；空输入返回空数组。
 */
export function buildDifficultySolveStats(
  submissions: Submission[],
): DifficultyBucketStat[] {
  const byProblem = new Map<
    string,
    { difficulty: number | null; solved: boolean }
  >();
  for (const submission of submissions) {
    const key = problemKey(submission);
    const problem = byProblem.get(key) ?? { difficulty: null, solved: false };
    if (problem.difficulty === null) problem.difficulty = submission.difficulty;
    if (submission.verdict === "accepted") problem.solved = true;
    byProblem.set(key, problem);
  }

  const counts = new Map<number, { solved: number; attempted: number }>();
  for (const { difficulty, solved } of byProblem.values()) {
    if (difficulty === null || difficulty <= 0) continue;
    const bucket = Math.floor(difficulty / 100) * 100;
    const stat = counts.get(bucket) ?? { solved: 0, attempted: 0 };
    if (solved) stat.solved += 1;
    else stat.attempted += 1;
    counts.set(bucket, stat);
  }
  if (counts.size === 0) return [];

  const buckets = [...counts.keys()];
  const min = Math.min(...buckets);
  const max = Math.max(...buckets);
  const result: DifficultyBucketStat[] = [];
  for (let bucket = min; bucket <= max; bucket += 100) {
    const stat = counts.get(bucket);
    result.push({
      bucket,
      solved: stat?.solved ?? 0,
      attempted: stat?.attempted ?? 0,
    });
  }
  return result;
}

export interface ProblemLogEntry {
  key: string;
  platform: PlatformId;
  problemId: string;
  name: string;
  url: string | null;
  score: number | null;
  difficulty: number | null;
  verdict: SubmissionVerdict;
  submittedAt: string;
}

export interface ProblemLogDay {
  date: string;
  problems: ProblemLogEntry[];
}

function submittedAtMs(submission: Submission): number {
  const parsed = Date.parse(submission.submittedAt);
  return Number.isNaN(parsed) ? Number.NEGATIVE_INFINITY : parsed;
}

/**
 * 按题去重的做题日志：每题选一条代表提交——AC 优先于非 AC，同级取
 * submittedAt 较晚者（无效日期视为 -Infinity，平局取后出现者）。按被选
 * 提交的上海时区日期分组（无效日期的题整体丢弃），日期降序，日内按
 * submittedAt 降序。难度取该题全部提交中首个非空值（全空为 null）。
 */
export function buildProblemLog(submissions: Submission[]): ProblemLogDay[] {
  const selected = new Map<string, Submission>();
  const difficulties = new Map<string, number>();
  for (const submission of submissions) {
    const key = problemKey(submission);
    if (submission.difficulty !== null && !difficulties.has(key)) {
      difficulties.set(key, submission.difficulty);
    }
    const current = selected.get(key);
    if (!current) {
      selected.set(key, submission);
      continue;
    }
    const candidateAccepted = submission.verdict === "accepted";
    const currentAccepted = current.verdict === "accepted";
    if (candidateAccepted !== currentAccepted) {
      if (candidateAccepted) selected.set(key, submission);
      continue;
    }
    if (submittedAtMs(submission) >= submittedAtMs(current)) {
      selected.set(key, submission);
    }
  }

  const byDate = new Map<string, ProblemLogEntry[]>();
  for (const submission of selected.values()) {
    const parsed = Date.parse(submission.submittedAt);
    if (Number.isNaN(parsed)) continue;
    const date = formatShanghaiDate(new Date(parsed));
    const key = problemKey(submission);
    const problems = byDate.get(date) ?? [];
    problems.push({
      key,
      platform: submission.identity.platform,
      problemId: submission.problemId,
      name: submission.problemName ?? submission.problemId,
      url: submission.problemUrl ?? null,
      score: submission.score,
      difficulty: difficulties.get(key) ?? null,
      verdict: submission.verdict,
      submittedAt: submission.submittedAt,
    });
    byDate.set(date, problems);
  }

  return [...byDate.entries()]
    .map(([date, problems]) => ({
      date,
      problems: problems.sort(
        (a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt),
      ),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
