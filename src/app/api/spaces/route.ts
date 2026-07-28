import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { PROFILE_FIELD_DEFAULTS, generateSlug } from "@/lib/profile";
import { VISITOR_COOKIE, createVisitorSession, getVisitorSlug } from "@/lib/visitor";
import { isOfflineDevelopment } from "@/lib/runtime";
import { rejectCrossOriginMutation, rejectInvalidContentLength } from "@/lib/request-security";
import { takeRateLimit } from "@/lib/rate-limit";
import { withTransientDatabaseRetry } from "@/lib/database-retry";

function clientAddress(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")
    || "unknown";
}

export async function HEAD() {
  try {
    await withTransientDatabaseRetry(
      () => prisma.$queryRaw`SELECT 1`,
      1,
      0,
    );
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return new NextResponse(null, {
      status: 503,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}

export async function POST(request: NextRequest) {
  const originError = rejectCrossOriginMutation(request);
  if (originError) return originError;
  const sizeError = rejectInvalidContentLength(request, 1024);
  if (sizeError) return sizeError;

  const existing = await getVisitorSlug();
  if (existing) {
    if (isOfflineDevelopment()) return NextResponse.json({ slug: existing, existing: true });
    const user = await prisma.user.findUnique({ where: { slug: existing }, select: { slug: true } });
    if (user) return NextResponse.json({ slug: user.slug, existing: true });
  }

  const address = clientAddress(request);
  if (!takeRateLimit(`space-create:${address}`, 3, 24 * 60 * 60 * 1000)) {
    return NextResponse.json({ error: "创建空间过于频繁" }, { status: 429 });
  }

  if (isOfflineDevelopment()) {
    const slug = generateSlug();
    return sessionResponse(slug, true);
  }

  const firstSlug = generateSlug();
  createVisitorSession(firstSlug);

  let created: { slug: string } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    try {
      created = await withTransientDatabaseRetry(() => prisma.user.create({
        data: {
          slug: attempt === 0 ? firstSlug : generateSlug(),
          ...PROFILE_FIELD_DEFAULTS,
        },
        select: { slug: true },
      }), 2, 200);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
        console.error("[spaces:create] database unavailable", error);
        return NextResponse.json(
          { error: "数据库暂时不可用，请稍后重试" },
          { status: 503 },
        );
      }
    }
  }

  if (!created) return NextResponse.json({ error: "无法创建用户空间" }, { status: 503 });
  return sessionResponse(created.slug, false);
}

function sessionResponse(slug: string, offline: boolean) {
  const response = NextResponse.json({ slug, offline });
  response.cookies.set(VISITOR_COOKIE, createVisitorSession(slug), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
