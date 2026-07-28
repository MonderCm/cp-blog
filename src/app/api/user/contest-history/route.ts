import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchCFContestHistory } from "@/lib/cf-api";
import { fetchAtCContestHistory } from "@/lib/atc-api";
import { fetchNCContestHistory } from "@/lib/nc-api";
import { getUserBySlug, isValidSlug } from "@/lib/profile";
import { isOfflineDevelopment } from "@/lib/runtime";
import { BoundedCache } from "@/lib/bounded-cache";
import { cleanHandle } from "@/lib/validation";
import { withDatabaseAvailabilityGuard } from "@/lib/database-availability";

const MEMORY_CACHE_TTL = 60 * 60 * 1000;
const memoryCache = new BoundedCache<string, object>(500, MEMORY_CACHE_TTL);

type Handles = { cfHandle: string; atcHandle: string; ncHandle: string };

async function fetchHistories(slug: string, handles: Handles, degraded = false) {
  const cacheKey = [slug, handles.cfHandle, handles.atcHandle, handles.ncHandle].join("|");
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const [cfContestHistory, atcContestHistory, ncContestHistory] = await Promise.all([
    fetchCFContestHistory(handles.cfHandle),
    fetchAtCContestHistory(handles.atcHandle),
    fetchNCContestHistory(handles.ncHandle),
  ]);
  const body = { cfContestHistory, atcContestHistory, ncContestHistory, cached: false, degraded };
  memoryCache.set(cacheKey, body);
  return body;
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") || "";
  if (!slug || !isValidSlug(slug)) {
    return NextResponse.json({ error: "slug required" }, { status: 400 });
  }

  const queryHandles: Handles = {
    cfHandle: cleanHandle(request.nextUrl.searchParams.get("cfHandle")) ?? "",
    atcHandle: cleanHandle(request.nextUrl.searchParams.get("atcHandle")) ?? "",
    ncHandle: cleanHandle(request.nextUrl.searchParams.get("ncHandle")) ?? "",
  };

  if (isOfflineDevelopment()) {
    const profile = await getUserBySlug(slug);
    return NextResponse.json(await fetchHistories(slug, {
      cfHandle: profile?.cfHandle || queryHandles.cfHandle,
      atcHandle: profile?.atcHandle || queryHandles.atcHandle,
      ncHandle: profile?.ncHandle || queryHandles.ncHandle,
    }, true));
  }

  if (process.env.NODE_ENV === "development" && (queryHandles.cfHandle || queryHandles.atcHandle || queryHandles.ncHandle)) {
    return NextResponse.json(await fetchHistories(slug, queryHandles, true));
  }

  try {
    const user = await withDatabaseAvailabilityGuard(() => prisma.user.findUnique({
      where: { slug },
      select: { cfHandle: true, atcHandle: true, ncHandle: true },
    }));
    if (!user) return NextResponse.json({ error: "user not found" }, { status: 404 });
    return NextResponse.json(await fetchHistories(slug, user));
  } catch (error) {
    const profile = await getUserBySlug(slug);
    const fallback = {
      cfHandle: queryHandles.cfHandle || profile?.cfHandle || "",
      atcHandle: queryHandles.atcHandle || profile?.atcHandle || "",
      ncHandle: queryHandles.ncHandle || profile?.ncHandle || "",
    };
    if (!fallback.cfHandle && !fallback.atcHandle && !fallback.ncHandle) {
      console.warn(`[contest-history:${slug}] no handles available after database failure`, error);
      return NextResponse.json({ error: "比赛历史暂时无法加载" }, { status: 503 });
    }
    console.warn(`[contest-history:${slug}] database unavailable; using live history fallback`);
    return NextResponse.json(await fetchHistories(slug, fallback, true));
  }
}
