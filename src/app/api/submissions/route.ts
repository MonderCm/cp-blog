import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshUserSubmissions } from "@/lib/refresh-user";
import { isValidSlug } from "@/lib/profile";
import { getVisitorSlug } from "@/lib/visitor";
import { clearRateLimit, takeRateLimit } from "@/lib/rate-limit";
import { isOfflineDevelopment } from "@/lib/runtime";
import { BoundedCache } from "@/lib/bounded-cache";
import { groupSubmissions, type SubmissionShapeInput } from "@/lib/submission-shape";
import { fetchCFSubmissions } from "@/lib/cf-api";
import { fetchAtCSubmissions } from "@/lib/atc-api";
import { fetchNCSubmissions } from "@/lib/nc-api";
import { cleanHandle } from "@/lib/validation";
import { withDatabaseAvailabilityGuard } from "@/lib/database-availability";

/**
 * GET /api/submissions?slug=xxx
 * 读取指定用户的提交记录(三平台合并),DB 缓存优先
 */

const CACHE_TTL = 4 * 60 * 60 * 1000;
const MEMORY_CACHE_TTL = 60 * 1000;

export const maxDuration = 60;

const memoryCache = new BoundedCache<string, object>(500, MEMORY_CACHE_TTL);
const refreshing = new Set<string>();

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") || "";
  const forceRefresh = searchParams.get("refresh") === "1";

  if (!slug || !isValidSlug(slug)) {
    return NextResponse.json({ error: "slug required" }, { status: 400 });
  }
  if (isOfflineDevelopment()) {
    return NextResponse.json({ cf: [], atc: [], nc: [], cached: true, refreshing: false, offline: true });
  }
  if (forceRefresh && (await getVisitorSlug()) !== slug) {
    return NextResponse.json({ error: "只能刷新自己的空间" }, { status: 403 });
  }
  if (forceRefresh && !takeRateLimit(`submissions-force:${slug}`, 6, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "刷新过于频繁" }, { status: 429 });
  }

  const cacheKey = `subs:${slug}`;
  if (forceRefresh) memoryCache.delete(cacheKey);
  const cached = memoryCache.get(cacheKey);
  if (!forceRefresh && cached) {
    return NextResponse.json(cached);
  }

  const queryHandles = {
    cf: cleanHandle(searchParams.get("cfHandle")) ?? "",
    atc: cleanHandle(searchParams.get("atcHandle")) ?? "",
    nc: cleanHandle(searchParams.get("ncHandle")) ?? "",
  };
  const degradedKey = `subs-degraded:${slug}:${queryHandles.cf}:${queryHandles.atc}:${queryHandles.nc}`;
  const degradedCached = memoryCache.get(degradedKey);
  if (!forceRefresh && degradedCached) return NextResponse.json(degradedCached);

  if (process.env.NODE_ENV === "development" && (queryHandles.cf || queryHandles.atc || queryHandles.nc)) {
    const live = await fetchLiveSubmissions(queryHandles.cf, queryHandles.atc, queryHandles.nc);
    if (live) {
      const degraded = { ...live, cached: false, refreshing: false, degraded: true };
      memoryCache.set(degradedKey, degraded);
      return NextResponse.json(degraded);
    }
  }

  try {
    const user = await withDatabaseAvailabilityGuard(() => prisma.user.findUnique({
      where: { slug },
      select: {
        id: true,
        cfHandle: true,
        atcHandle: true,
        ncHandle: true,
        submissionsRefreshedAt: true,
      },
    }));
    if (!user) {
      return NextResponse.json({ error: "user not found" }, { status: 404 });
    }

    const cachedSubs = await prisma.submission.findMany({
      where: { userId: user.id },
      orderBy: { submitTime: "desc" },
    });

    const now = Date.now();
    const isFresh = forceRefresh
      ? false
      : user.submissionsRefreshedAt !== null
        && (now - user.submissionsRefreshedAt.getTime()) < CACHE_TTL;

    const latestAtC = cachedSubs.find((submission) => submission.platform === "AtC")?.submitTime;
    const atcFromSecond = latestAtC
      ? Math.max(0, Math.floor(latestAtC.getTime() / 1000) - 24 * 60 * 60)
      : Math.floor(Date.now() / 1000) - 366 * 24 * 60 * 60;

    const shouldRefresh = forceRefresh || (
      !isFresh && takeRateLimit(`submissions-auto:${slug}`, 1, CACHE_TTL)
    );
    if (shouldRefresh && !refreshing.has(slug)) {
      refreshing.add(slug);
      after(() => refreshSubmissionsInBackground(
        user.id,
        user.cfHandle,
        user.atcHandle,
        user.ncHandle,
        slug,
        {
          cfCount: 1000,
          atcFromSecond,
          atcMaxPages: 4,
          replaceAll: false,
          force: forceRefresh,
        },
      ));
    }

    const body = {
      cf: groupSubmissions(cachedSubs.filter((s) => s.platform === "CF")),
      atc: groupSubmissions(cachedSubs.filter((s) => s.platform === "AtC")),
      nc: groupSubmissions(cachedSubs.filter((s) => s.platform === "NC")),
      cached: isFresh,
      refreshing: refreshing.has(slug),
    };

    if (!forceRefresh) memoryCache.set(cacheKey, body);

    return NextResponse.json(body);
  } catch (e) {
    console.warn(`[submissions:${slug}] database unavailable:`, e);
    const cfHandle = queryHandles.cf;
    const atcHandle = queryHandles.atc;
    const ncHandle = queryHandles.nc;
    if (cfHandle || atcHandle || ncHandle) {
      const fallbackCached = memoryCache.get(degradedKey);
      if (fallbackCached) return NextResponse.json(fallbackCached);
      if (takeRateLimit(`submissions-live:${slug}`, 12, 60 * 60 * 1000)) {
        const live = await fetchLiveSubmissions(cfHandle, atcHandle, ncHandle);
        if (live) {
          const degraded = { ...live, cached: false, refreshing: false, degraded: true };
          memoryCache.set(degradedKey, degraded);
          return NextResponse.json(degraded);
        }
      }
    }
    return NextResponse.json(
      { error: "提交记录暂时无法加载，请稍后重试", degraded: true },
      { status: 503 },
    );
  }
}

async function fetchLiveSubmissions(cfHandle: string, atcHandle: string, ncHandle: string) {
  const [cfResult, atcResult, ncResult] = await Promise.allSettled([
    cfHandle ? fetchCFSubmissions(cfHandle, 500) : Promise.resolve([]),
    atcHandle ? fetchAtCSubmissions(atcHandle, {
      fromSecond: Math.floor(Date.now() / 1000) - 366 * 24 * 60 * 60,
      maxPages: 4,
    }) : Promise.resolve([]),
    ncHandle ? fetchNCSubmissions(ncHandle) : Promise.resolve([]),
  ]);
  if ([cfResult, atcResult, ncResult].every((result) => result.status === "rejected")) return null;

  const cf: SubmissionShapeInput[] = cfResult.status === "fulfilled"
    ? cfResult.value.filter((submission) => submission.verdict).map((submission) => ({
        submitTime: new Date(submission.creationTimeSeconds * 1000),
        problemId: `${submission.problem.contestId}${submission.problem.index}`,
        problemName: submission.problem.name,
        problemUrl: `https://codeforces.com/problemset/problem/${submission.problem.contestId}/${submission.problem.index}`,
        tags: submission.problem.tags || [],
        score: submission.problem.rating || 0,
        language: submission.programmingLanguage,
        verdict: submission.verdict,
      }))
    : [];
  const atc: SubmissionShapeInput[] = atcResult.status === "fulfilled"
    ? atcResult.value.map((submission) => ({
        submitTime: new Date(submission.submitTime * 1000),
        problemId: submission.problemId,
        problemName: submission.problemName,
        problemUrl: submission.problemUrl,
        tags: [],
        score: submission.score,
        language: submission.language,
        verdict: submission.verdict,
      }))
    : [];
  const nc: SubmissionShapeInput[] = ncResult.status === "fulfilled"
    ? ncResult.value.map((submission) => ({
        submitTime: new Date(submission.submitTime * 1000),
        problemId: submission.problemId,
        problemName: submission.problemName,
        problemUrl: submission.problemUrl,
        tags: [],
        score: submission.score,
        language: submission.language,
        verdict: submission.verdict,
      }))
    : [];
  return { cf: groupSubmissions(cf), atc: groupSubmissions(atc), nc: groupSubmissions(nc) };
}

async function refreshSubmissionsInBackground(
  userId: string,
  cfHandle: string,
  atcHandle: string,
  ncHandle: string,
  slug: string,
  options: Parameters<typeof refreshUserSubmissions>[4],
) {
  try {
    await refreshUserSubmissions(userId, cfHandle, atcHandle, ncHandle, options);
    memoryCache.delete(`subs:${slug}`);
  } catch (e) {
    clearRateLimit(`submissions-auto:${slug}`);
    console.warn(`[submissions:${slug}] background refresh failed:`, e);
  } finally {
    refreshing.delete(slug);
    memoryCache.delete(`subs:${slug}`);
  }
}
