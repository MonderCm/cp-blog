import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchCFSubmissions } from "@/lib/cf-api";
import { fetchAtCSubmissions } from "@/lib/atc-api";
import { isValidSlug } from "@/lib/profile";
import { internalError } from "@/lib/api";
import { takeRateLimit } from "@/lib/rate-limit";
import { isOfflineDevelopment } from "@/lib/runtime";
import { BoundedCache } from "@/lib/bounded-cache";
import { groupSubmissions, type SubmissionShapeInput } from "@/lib/submission-shape";

/**
 * GET /api/watch-targets/submissions?slug=xxx&targetId=yyy
 * 实时拉某视奸对象的 CF/AtC 提交并按天分组;返回格式与 /api/submissions 一致。
 * 牛客的 fetchNCSubmissions 只能拉登录者本人 → nc 恒为空数组。
 */

const MEMORY_CACHE_TTL = 5 * 60 * 1000;
const memoryCache = new BoundedCache<string, object>(500, MEMORY_CACHE_TTL);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") || "";
  const targetId = searchParams.get("targetId") || "";
  if (!isValidSlug(slug) || !targetId) {
    return NextResponse.json({ error: "slug and targetId required" }, { status: 400 });
  }
  if (isOfflineDevelopment()) {
    return NextResponse.json({ cf: [], atc: [], nc: [], cached: true, offline: true });
  }
  if (!takeRateLimit(`watch-subs:${slug}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "请求过于频繁" }, { status: 429 });
  }

  const cacheKey = `watch-subs:${targetId}`;
  const cached = memoryCache.get(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  try {
    const target = await prisma.watchTarget.findFirst({
      where: { id: targetId, user: { slug } },
    });
    if (!target) {
      return NextResponse.json({ error: "target not found" }, { status: 404 });
    }

    const [cfRes, atcRes] = await Promise.allSettled([
      target.cfHandle ? fetchCFSubmissions(target.cfHandle, 200) : Promise.resolve([]),
      target.atcHandle ? fetchAtCSubmissions(target.atcHandle) : Promise.resolve([]),
    ]);

    const cfSubs: SubmissionShapeInput[] = cfRes.status === "fulfilled"
      ? cfRes.value.map((s) => ({
          submitTime: new Date(s.creationTimeSeconds * 1000),
          problemId: `${s.problem.contestId}${s.problem.index}`,
          problemName: s.problem.name,
          problemUrl: `https://codeforces.com/problemset/problem/${s.problem.contestId}/${s.problem.index}`,
          tags: s.problem.tags || [],
          score: s.problem.rating || 0,
          language: s.programmingLanguage,
          verdict: s.verdict,
        }))
      : [];

    const atcSubs: SubmissionShapeInput[] = atcRes.status === "fulfilled"
      ? atcRes.value.map((s) => ({
          submitTime: new Date(s.submitTime * 1000),
          problemId: s.problemId,
          problemName: s.problemName,
          problemUrl: s.problemUrl,
          tags: [],
          score: s.score,
          language: s.language,
          verdict: s.verdict,
        }))
      : [];

    const body = {
      cf: groupSubmissions(cfSubs),
      atc: groupSubmissions(atcSubs),
      nc: [],
      cached: false,
    };
    memoryCache.set(cacheKey, body);
    return NextResponse.json(body);
  } catch (e) {
    return internalError(`watch-submissions:${slug}`, e);
  }
}
