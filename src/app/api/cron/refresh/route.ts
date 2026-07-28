import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { refreshUserRating, refreshUserSubmissions } from "@/lib/refresh-user";

/**
 * 定时任务:遍历所有 User,刷新三平台 rating 与最近提交
 * 触发:外部 cron(Vercel Cron / GitHub Actions),需带 Bearer CRON_SECRET
 */

const CONCURRENCY = 2; // 同时兼顾外部 API 限流和小型数据库连接池

async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const i = index++;
      if (i >= items.length) return;
      try { await worker(items[i]); } catch { /* counted by caller */ }
    }
  });
  await Promise.all(runners);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = { users: 0, updated: 0, partial: 0, failed: 0 };
    const errors: { slug: string; reason: string }[] = [];
    let cursor: string | undefined;

    while (true) {
      const users = await prisma.user.findMany({
        take: 100,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        orderBy: { id: "asc" },
        select: { id: true, slug: true, cfHandle: true, atcHandle: true, ncHandle: true },
      });
      if (users.length === 0) break;
      result.users += users.length;

      await runWithConcurrency(users, CONCURRENCY, async (user) => {
        try {
          const ratingResult = await refreshUserRating(
            user.id, user.cfHandle, user.atcHandle, user.ncHandle,
          );
          const subsResult = await refreshUserSubmissions(
            user.id, user.cfHandle, user.atcHandle, user.ncHandle,
          );

          if (ratingResult.failed.length > 0) {
            result.partial++;
            errors.push({ slug: user.slug, reason: `partial rating: ${ratingResult.failed.join(",")}` });
          } else if (subsResult.failed.length > 0) {
            result.partial++;
            errors.push({ slug: user.slug, reason: `partial subs: ${subsResult.failed.join(",")}` });
          } else {
            result.updated++;
          }
        } catch (e) {
          console.error(`[cron] refresh ${user.slug} failed:`, e);
          result.failed++;
          errors.push({ slug: user.slug, reason: "database update failed" });
        }
      });

      cursor = users[users.length - 1].id;
      if (users.length < 100) break;
    }

    return NextResponse.json({
      ...result,
      errors: errors.slice(0, 20),
      ts: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[cron] refresh failed:", e);
    return NextResponse.json({ error: "refresh failed" }, { status: 500 });
  }
}
