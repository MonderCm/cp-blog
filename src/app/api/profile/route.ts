import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getUserBySlug,
  isValidSlug,
  PROFILE_FIELD_DEFAULTS,
  deleteOfflineUserProfile,
  saveOfflineUserProfile,
} from "@/lib/profile";
import { getVisitorSlug } from "@/lib/visitor";
import { internalError } from "@/lib/api";
import { cleanHandle, cleanText, isAllowedAvatar, PROFILE_LIMITS } from "@/lib/validation";
import { isOfflineDevelopment } from "@/lib/runtime";
import { isTransientDatabaseError } from "@/lib/database-retry";
import { withDatabaseAvailabilityGuard } from "@/lib/database-availability";
import { rejectCrossOriginMutation, rejectInvalidContentLength } from "@/lib/request-security";

/**
 * GET    /api/profile?slug=xxx   读取用户资料
 * POST   /api/profile            更新自己的资料(cookie 所有权校验)
 * DELETE /api/profile?slug=xxx   删除自己的空间(cookie 所有权校验)
 */

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug");
  if (!slug || !isValidSlug(slug)) {
    return NextResponse.json({ error: "slug required" }, { status: 400 });
  }
  const user = await getUserBySlug(slug);
  if (!user) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(user);
}

export async function POST(request: NextRequest) {
  try {
    const originError = rejectCrossOriginMutation(request);
    if (originError) return originError;
    const sizeError = rejectInvalidContentLength(request, 16 * 1024);
    if (sizeError) return sizeError;
    const body = (await request.json()) as Partial<{
      slug: string;
      avatar: string;
      name: string;
      bio: string;
      signature: string;
      location: string;
      cfHandle: string;
      atcHandle: string;
      ncHandle: string;
    }>;

    const slug = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const visitor = await getVisitorSlug();
    if (!slug || !isValidSlug(slug)) {
      return NextResponse.json({ error: "slug required" }, { status: 400 });
    }
    if (slug !== visitor) {
      return NextResponse.json({ error: "只能修改自己的空间" }, { status: 403 });
    }

    const patch: Record<string, string> = {};
    const fields: (keyof typeof PROFILE_FIELD_DEFAULTS)[] = [
      "avatar", "name", "bio", "signature", "location",
      "cfHandle", "atcHandle", "ncHandle",
    ];
    for (const k of fields) {
      const v = body[k];
      if (v === undefined) continue;
      const cleaned = k.endsWith("Handle")
        ? cleanHandle(v, PROFILE_LIMITS[k])
        : cleanText(v, PROFILE_LIMITS[k]);
      if (cleaned === null || (k === "avatar" && !isAllowedAvatar(cleaned))) {
        return NextResponse.json({ error: `${k} 格式或长度不合法` }, { status: 400 });
      }
      patch[k] = cleaned;
    }

    const saveDevelopmentFallback = async () => {
      const localUser = await saveOfflineUserProfile({
        slug,
        ...PROFILE_FIELD_DEFAULTS,
        ...patch,
      });
      console.warn(`[profile:update] database unavailable; saved ${slug} to local development store`);
      return NextResponse.json({ ...localUser, offline: true, warning: "数据库暂不可用，已保存到本地开发存储" });
    };

    if (isOfflineDevelopment()) {
      const current = await getUserBySlug(slug);
      const user = await saveOfflineUserProfile({
        slug,
        ...PROFILE_FIELD_DEFAULTS,
        ...current,
        ...patch,
      });
      return NextResponse.json({ ...user, offline: true });
    }

    let current;
    try {
      current = await withDatabaseAvailabilityGuard(() => prisma.user.findUnique({
        where: { slug },
        select: {
          id: true,
          avatar: true,
          name: true,
          bio: true,
          signature: true,
          location: true,
          cfHandle: true,
          atcHandle: true,
          ncHandle: true,
        },
      }));
    } catch (error) {
      if (process.env.NODE_ENV === "development" && isTransientDatabaseError(error)) {
        return saveDevelopmentFallback();
      }
      throw error;
    }
    if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });

    const changedPlatforms = [
      ["CF", "cfHandle", "cfRating", "cfRank", "cfMaxRating", "cfMaxRank"],
      ["AtC", "atcHandle", "atcRating", "atcRank", "atcMaxRating", "atcMaxRank"],
      ["NC", "ncHandle", "ncRating", "ncRank", "ncMaxRating", "ncMaxRank"],
    ].filter(([, handle]) => patch[handle] !== undefined && patch[handle] !== current[handle as "cfHandle"]);

    let user;
    try {
      user = await withDatabaseAvailabilityGuard(() => prisma.$transaction(async (tx) => {
        for (const [platform] of changedPlatforms) {
          await tx.ratingPoint.deleteMany({ where: { userId: current.id, platform } });
          await tx.submission.deleteMany({ where: { userId: current.id, platform } });
        }
        const resetPatch: Record<string, string | number | null> = { ...patch };
        if (changedPlatforms.length > 0) {
          resetPatch.ratingRefreshedAt = null;
          resetPatch.submissionsRefreshedAt = null;
        }
        for (const [, , rating, rank, maxRating, maxRank] of changedPlatforms) {
          resetPatch[rating] = 0;
          resetPatch[rank] = "unrated";
          resetPatch[maxRating] = 0;
          resetPatch[maxRank] = "unrated";
        }
        return tx.user.update({
          where: { id: current.id },
          data: resetPatch,
          select: {
            slug: true,
            avatar: true,
            name: true,
            bio: true,
            signature: true,
            location: true,
            cfHandle: true,
            atcHandle: true,
            ncHandle: true,
          },
        });
      }, { maxWait: 3_000, timeout: 8_000 }));
    } catch (error) {
      if (process.env.NODE_ENV === "development" && isTransientDatabaseError(error)) {
        return saveDevelopmentFallback();
      }
      throw error;
    }

    return NextResponse.json({
      slug: user.slug,
      avatar: user.avatar,
      name: user.name,
      bio: user.bio,
      signature: user.signature,
      location: user.location,
      cfHandle: user.cfHandle,
      atcHandle: user.atcHandle,
      ncHandle: user.ncHandle,
    });
  } catch (e) {
    return internalError("profile:update", e);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const originError = rejectCrossOriginMutation(request);
    if (originError) return originError;
    const slug = request.nextUrl.searchParams.get("slug");
    if (!slug || !isValidSlug(slug)) {
      return NextResponse.json({ error: "slug required" }, { status: 400 });
    }
    if (slug !== (await getVisitorSlug())) {
      return NextResponse.json({ error: "只能删除自己的空间" }, { status: 403 });
    }

    if (isOfflineDevelopment()) {
      await deleteOfflineUserProfile(slug);
      return NextResponse.json({ ok: true, offline: true });
    }

    const user = await prisma.user.findUnique({ where: { slug }, select: { id: true } });
    if (!user) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }

    await prisma.user.delete({ where: { id: user.id }, select: { id: true } });

    return NextResponse.json({ ok: true });
  } catch (e) {
    return internalError("profile:delete", e);
  }
}
