import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshUserRating } from "@/lib/refresh-user";
import { getUserBySlug, isValidSlug } from "@/lib/profile";
import { getVisitorSlug } from "@/lib/visitor";
import { internalError } from "@/lib/api";
import { takeRateLimit } from "@/lib/rate-limit";
import { isOfflineDevelopment } from "@/lib/runtime";
import { BoundedCache } from "@/lib/bounded-cache";
import { fetchCFRating } from "@/lib/cf-api";
import { fetchAtCRating } from "@/lib/atc-api";
import { fetchNCRating } from "@/lib/nc-api";
import { cleanHandle } from "@/lib/validation";
import { withDatabaseAvailabilityGuard } from "@/lib/database-availability";

/**
 * GET /api/user?slug=xxx
 * 读取指定用户三平台 rating;DB 缓存优先,过期则后台回源
 *
 * 不再接受 cf/atc/nc 三参,handle 由 slug 关联的用户记录决定
 */

const CACHE_TTL = 4 * 60 * 60 * 1000;       // 4h: DB 数据被认为"新鲜"
const MEMORY_CACHE_TTL = 60 * 1000;          // 1min: 进程内 micro-cache

export const maxDuration = 60;

const memoryCache = new BoundedCache<string, object>(500, MEMORY_CACHE_TTL);
const refreshing = new Set<string>();

interface RatingPointRow { platform: string; date: string; rating: number; }

interface UserRow {
  cfHandle: string; atcHandle: string; ncHandle: string;
  cfRating: number; cfRank: string; cfMaxRating: number; cfMaxRank: string;
  atcRating: number; atcRank: string; atcMaxRating: number; atcMaxRank: string;
  ncRating: number; ncRank: string; ncMaxRating: number; ncMaxRank: string;
  ratingRefreshedAt: Date | null;
  ratingPoints: RatingPointRow[];
}

const USER_SELECT = {
  id: true,
  cfHandle: true, atcHandle: true, ncHandle: true,
  cfRating: true, cfRank: true, cfMaxRating: true, cfMaxRank: true,
  atcRating: true, atcRank: true, atcMaxRating: true, atcMaxRank: true,
  ncRating: true, ncRank: true, ncMaxRating: true, ncMaxRank: true,
  ratingRefreshedAt: true,
  ratingPoints: { select: { platform: true, date: true, rating: true } },
} as const;

function shapeBody(user: UserRow, cached: boolean) {
  const points = user.ratingPoints || [];
  const shape = (h: string, key: "CF" | "AtC" | "NC") => {
    const prefix = key === "CF" ? "cf" : key === "AtC" ? "atc" : "nc";
    return {
      handle: h,
      rating: user[`${prefix}Rating` as `cfRating`],
      rank: user[`${prefix}Rank` as `cfRank`],
      maxRating: user[`${prefix}MaxRating` as `cfMaxRating`],
      maxRank: user[`${prefix}MaxRank` as `cfMaxRank`],
      history: points
        .filter((p) => p.platform === key)
        .map((p) => ({ date: p.date.replace(/\//g, "-"), rating: p.rating })),
    };
  };
  return {
    cf: shape(user.cfHandle, "CF"),
    atc: shape(user.atcHandle, "AtC"),
    nc: shape(user.ncHandle, "NC"),
    cached,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") || "";
  const forceRefresh = searchParams.get("refresh") === "1";

  if (!slug || !isValidSlug(slug)) {
    return NextResponse.json({ error: "slug required" }, { status: 400 });
  }
  if (isOfflineDevelopment()) {
    const profile = await getUserBySlug(slug);
    const empty = (handle = "") => ({ handle, rating: 0, rank: "unrated", maxRating: 0, maxRank: "unrated", history: [] });
    return NextResponse.json({
      cf: empty(profile?.cfHandle),
      atc: empty(profile?.atcHandle),
      nc: empty(profile?.ncHandle),
      cached: true,
      refreshing: false,
      offline: true,
    });
  }
  if (forceRefresh && (await getVisitorSlug()) !== slug) {
    return NextResponse.json({ error: "只能刷新自己的空间" }, { status: 403 });
  }
  if (forceRefresh && !takeRateLimit(`rating-force:${slug}`, 6, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "刷新过于频繁" }, { status: 429 });
  }

  const cacheKey = `user:${slug}`;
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
  const degradedKey = `rating-degraded:${slug}:${queryHandles.cf}:${queryHandles.atc}:${queryHandles.nc}`;
  const degradedCached = memoryCache.get(degradedKey);
  if (!forceRefresh && degradedCached) return NextResponse.json(degradedCached);

  // 本地开发页面已经携带经过服务端校验的 handle；远程 DB 失联时直接回源，避免每次先等连接超时。
  if (process.env.NODE_ENV === "development" && (queryHandles.cf || queryHandles.atc || queryHandles.nc)) {
    const [cf, atc, nc] = await Promise.all([
      fetchCFRating(queryHandles.cf),
      fetchAtCRating(queryHandles.atc),
      fetchNCRating(queryHandles.nc),
    ]);
    const degraded = { cf, atc, nc, cached: false, refreshing: false, degraded: true };
    memoryCache.set(degradedKey, degraded);
    return NextResponse.json(degraded);
  }

  try {
    const user = await withDatabaseAvailabilityGuard(() => prisma.user.findUnique({
      where: { slug },
      select: USER_SELECT,
    }));

    if (!user) {
      return NextResponse.json({ error: "user not found" }, { status: 404 });
    }

    const now = Date.now();
    const isFresh = forceRefresh
      ? false
      : user.ratingRefreshedAt !== null && (now - user.ratingRefreshedAt.getTime()) < CACHE_TTL;

    const body = shapeBody(user, isFresh);
    const shouldRefresh = forceRefresh || (
      !isFresh && takeRateLimit(`rating-auto:${slug}`, 1, CACHE_TTL)
    );
    if (shouldRefresh && !refreshing.has(slug)) {
      refreshing.add(slug);
      after(() => refreshUserInBackground(
        slug,
        user.id,
        user.cfHandle,
        user.atcHandle,
        user.ncHandle,
      ));
    }

    const responseBody = { ...body, refreshing: refreshing.has(slug) };
    if (!forceRefresh) memoryCache.set(cacheKey, responseBody);
    return NextResponse.json(responseBody);
  } catch (e) {
    console.warn(`[user:${slug}] database unavailable:`, e);
    const cfHandle = queryHandles.cf;
    const atcHandle = queryHandles.atc;
    const ncHandle = queryHandles.nc;
    if (cfHandle || atcHandle || ncHandle) {
      const fallbackCached = memoryCache.get(degradedKey);
      if (fallbackCached) return NextResponse.json(fallbackCached);
      if (takeRateLimit(`rating-live:${slug}`, 12, 60 * 60 * 1000)) {
        const [cf, atc, nc] = await Promise.all([
          fetchCFRating(cfHandle),
          fetchAtCRating(atcHandle),
          fetchNCRating(ncHandle),
        ]);
        const degraded = { cf, atc, nc, cached: false, refreshing: false, degraded: true };
        memoryCache.set(degradedKey, degraded);
        return NextResponse.json(degraded);
      }
    }
    return internalError(`user:${slug}`, e);
  }
}

async function refreshUserInBackground(
  slug: string,
  userId: string,
  cfHandle: string,
  atcHandle: string,
  ncHandle: string,
) {
  try {
    await refreshUserRating(userId, cfHandle, atcHandle, ncHandle);
    memoryCache.delete(`user:${slug}`);
  } catch (e) {
    console.warn(`[user:${slug}] background refresh failed:`, e);
  } finally {
    refreshing.delete(slug);
  }
}
