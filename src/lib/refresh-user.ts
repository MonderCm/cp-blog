/**
 * 共享的 User 数据刷新逻辑，消除 /api/user、/api/cron/refresh、seed-user 三处重复。
 *
 * - refreshUserRating(): 拉取三平台 rating + history，写入 User + RatingPoint
 * - refreshUserSubmissions(): 拉取三平台提交记录，写入 Submission（去重）
 *
 * 所有拉取 fail-safe：单平台失败不影响其他平台，函数始终不抛异常。
 */

import { prisma } from "@/lib/prisma";
import {
  fetchCFRating,
  fetchCFRatingHistory,
  fetchCFSubmissions,
} from "@/lib/cf-api";
import { fetchAtCRating, fetchAtCSubmissions } from "@/lib/atc-api";
import { fetchNCRating, fetchNCSubmissions } from "@/lib/nc-api";

/* ========== Rating ========== */

export interface RatingRefreshResult {
  updated: string[];
  /** 拉取失败的平台 */
  failed: string[];
}

/**
 * 拉取三平台 rating + history，写入 User 表（rating/rank/max）和 RatingPoint 表。
 * 传空 handle 的平台会被跳过。
 */
export async function refreshUserRating(
  userId: string,
  cfHandle: string,
  atcHandle: string,
  ncHandle: string,
): Promise<RatingRefreshResult> {
  const result: RatingRefreshResult = { updated: [], failed: [] };

  const [cfR, cfH, atcR, ncR] = await Promise.allSettled([
    cfHandle ? fetchCFRating(cfHandle) : Promise.resolve(null),
    cfHandle ? fetchCFRatingHistory(cfHandle) : Promise.resolve([]),
    atcHandle ? fetchAtCRating(atcHandle) : Promise.resolve(null),
    ncHandle ? fetchNCRating(ncHandle) : Promise.resolve(null),
  ]);

  const patch: Record<string, number | string> = {};

  // fetch*Rating 失败时返回全 0 的空结果而不是抛错;把它当失败处理,
  // 避免瞬时抓取失败把库里已有的真实分数覆盖成 0
  const isEmpty = (v: { rating: number; maxRating: number } | null) =>
    !v || (v.rating === 0 && v.maxRating === 0);

  if (cfHandle && cfR.status === "fulfilled" && cfR.value && !isEmpty(cfR.value)) {
    patch.cfRating = cfR.value.rating;
    patch.cfRank = cfR.value.rank;
    patch.cfMaxRating = cfR.value.maxRating;
    patch.cfMaxRank = cfR.value.maxRank;
    result.updated.push("CF");
  } else if (cfHandle) {
    result.failed.push("CF");
  }

  if (atcHandle && atcR.status === "fulfilled" && atcR.value && !isEmpty(atcR.value)) {
    patch.atcRating = atcR.value.rating;
    patch.atcRank = atcR.value.rank;
    patch.atcMaxRating = atcR.value.maxRating;
    patch.atcMaxRank = atcR.value.maxRank;
    result.updated.push("AtC");
  } else if (atcHandle) {
    result.failed.push("AtC");
  }

  if (ncHandle && ncR.status === "fulfilled" && ncR.value && !isEmpty(ncR.value)) {
    patch.ncRating = ncR.value.rating;
    patch.ncRank = ncR.value.rank;
    patch.ncMaxRating = ncR.value.maxRating;
    patch.ncMaxRank = ncR.value.maxRank;
    result.updated.push("NC");
  } else if (ncHandle) {
    result.failed.push("NC");
  }

  if (cfHandle && cfH.status === "rejected" && !result.failed.includes("CF")) {
    result.failed.push("CF");
  }

  // RatingPoint 历史只替换成功平台，避免瞬时故障清空已有曲线。
  const cfHist = cfH.status === "fulfilled" ? cfH.value : [];
  const atcHist = atcR.status === "fulfilled" && atcR.value?.history ? atcR.value.history : [];
  const ncHist = ncR.status === "fulfilled" && ncR.value?.history ? ncR.value.history : [];

  const successfulPoints: Array<{ platform: string; points: { userId: string; platform: string; date: string; rating: number }[] }> = [];
  if (!cfHandle || (cfR.status === "fulfilled" && !isEmpty(cfR.value) && cfH.status === "fulfilled")) {
    successfulPoints.push({ platform: "CF", points: cfHist.map((p) => ({ userId, platform: "CF", date: p.date, rating: p.rating })) });
  }
  if (!atcHandle || (atcR.status === "fulfilled" && !isEmpty(atcR.value))) {
    successfulPoints.push({ platform: "AtC", points: atcHist.map((p) => ({ userId, platform: "AtC", date: p.date, rating: p.rating })) });
  }
  if (!ncHandle || (ncR.status === "fulfilled" && !isEmpty(ncR.value))) {
    successfulPoints.push({ platform: "NC", points: ncHist.map((p) => ({ userId, platform: "NC", date: p.date, rating: p.rating })) });
  }
  for (const item of successfulPoints) {
    await prisma.$transaction(async (tx) => {
      await tx.ratingPoint.deleteMany({ where: { userId, platform: item.platform } });
      if (item.points.length > 0) await tx.ratingPoint.createMany({ data: item.points });
    });
  }

  if (Object.keys(patch).length > 0) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        ...patch,
        ...(result.failed.length === 0 ? { ratingRefreshedAt: new Date() } : {}),
      },
      select: { id: true },
    });
  } else if (result.failed.length === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { ratingRefreshedAt: new Date() },
      select: { id: true },
    });
  }

  return result;
}

/* ========== Submissions ========== */

export interface SubmissionsRefreshResult {
  total: number;
  failed: string[];
}

/**
 * 拉取三平台提交记录，写入 Submission 表（skipDuplicates）。
 * cfCount 控制 CF 拉取条数（默认 5000，覆盖注册至今的全部提交）。
 */
export async function refreshUserSubmissions(
  userId: string,
  cfHandle: string,
  atcHandle: string,
  ncHandle: string,
  opts?: {
    cfCount?: number;
    atcFromSecond?: number;
    atcMaxPages?: number;
    replaceAll?: boolean;
    force?: boolean;
  },
): Promise<SubmissionsRefreshResult> {
  const cfCount = opts?.cfCount ?? 5000;

  const result: SubmissionsRefreshResult = { total: 0, failed: [] };

  const [cfSubs, atcSubs, ncSubs] = await Promise.allSettled([
    cfHandle ? fetchCFSubmissions(cfHandle, cfCount) : Promise.resolve([]),
    atcHandle ? fetchAtCSubmissions(atcHandle, {
      fromSecond: opts?.atcFromSecond,
      maxPages: opts?.atcMaxPages,
    }) : Promise.resolve([]),
    ncHandle ? fetchNCSubmissions(ncHandle) : Promise.resolve([]),
  ]);

  type SubmissionRow = {
    userId: string;
    platform: string;
    problemId: string;
    problemName: string;
    problemUrl: string;
    tags: string[];
    score: number;
    submitTime: Date;
    language: string;
    verdict: string;
  };
  const byPlatform = new Map<string, SubmissionRow[]>();

  if (cfSubs.status === "fulfilled") {
    // CF 测评中的提交可能缺 verdict,跳过(下轮刷新自带最终结果)
    const filtered = cfSubs.value.filter((s) => s.verdict);
    byPlatform.set("CF", filtered.map((s) => ({
        userId,
        platform: "CF" as const,
        problemId: `${s.problem.contestId}${s.problem.index}`,
        problemName: s.problem.name,
        problemUrl: `https://codeforces.com/problemset/problem/${s.problem.contestId}/${s.problem.index}`,
        tags: s.problem.tags || [],
        score: s.problem.rating || 0,
        submitTime: new Date(s.creationTimeSeconds * 1000),
        language: s.programmingLanguage,
        verdict: s.verdict,
      })));
  } else if (cfHandle) {
    result.failed.push("CF");
  }

  if (atcSubs.status === "fulfilled") {
    byPlatform.set("AtC", atcSubs.value.map((s) => ({
        userId,
        platform: "AtC" as const,
        problemId: s.problemId,
        problemName: s.problemName,
        problemUrl: s.problemUrl,
        tags: [] as string[],
        score: s.score,
        submitTime: new Date(s.submitTime * 1000),
        language: s.language,
        verdict: s.verdict,
      })));
  } else if (atcHandle) {
    result.failed.push("AtC");
  }

  if (ncSubs.status === "fulfilled") {
    byPlatform.set("NC", ncSubs.value.map((s) => ({
        userId,
        platform: "NC" as const,
        problemId: s.problemId,
        problemName: s.problemName,
        problemUrl: s.problemUrl,
        tags: [] as string[],
        score: s.score,
        submitTime: new Date(s.submitTime * 1000),
        language: s.language,
        verdict: s.verdict,
      })));
  } else if (ncHandle) {
    result.failed.push("NC");
  }

  for (const [platform, rows] of byPlatform) {
    const deleteWhere = opts?.replaceAll === false
      ? (() => {
          const earliest = rows.reduce<Date | null>(
            (value, row) => !value || row.submitTime < value ? row.submitTime : value,
            null,
          );
          return earliest
            ? { userId, platform, submitTime: { gte: earliest } }
            : { userId, platform, submitTime: { gt: new Date() } };
        })()
      : { userId, platform };

    await prisma.$transaction([
      prisma.submission.deleteMany({ where: deleteWhere }),
      ...(rows.length > 0
        ? [prisma.submission.createMany({ data: rows, skipDuplicates: true })]
        : []),
    ]);
    result.total += rows.length;
  }
  if (result.failed.length === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { submissionsRefreshedAt: new Date() },
      select: { id: true },
    });
  }
  return result;
}
