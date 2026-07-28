import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir, readdir, unlink } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import sharp from "sharp";
import { isValidSlug } from "@/lib/profile";
import { getVisitorSlug } from "@/lib/visitor";
import { internalError } from "@/lib/api";
import { takeRateLimit } from "@/lib/rate-limit";
import { rejectCrossOriginMutation, rejectInvalidContentLength } from "@/lib/request-security";
import { assertPersistentUploadStorage, avatarUploadDirectory, avatarUploadPublicUrl } from "@/lib/storage";
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PIXELS = 16_000_000;

/**
 * POST /api/upload-avatar
 * formData: file=<image>, slug=<user-slug>
 * 头像按 slug 隔离命名,避免多用户互相覆盖
 */
export async function POST(request: NextRequest) {
  try {
    const originError = rejectCrossOriginMutation(request);
    if (originError) return originError;
    const sizeError = rejectInvalidContentLength(request, MAX_SIZE + 256 * 1024, true);
    if (sizeError) return sizeError;
    assertPersistentUploadStorage();
    const uploadDir = avatarUploadDirectory();
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const slugRaw = formData.get("slug");
    const slug = typeof slugRaw === "string" ? slugRaw : "";

    if (!file) {
      return NextResponse.json({ error: "未选择文件" }, { status: 400 });
    }
    if (!slug || !isValidSlug(slug)) {
      return NextResponse.json({ error: "slug required" }, { status: 400 });
    }
    if (slug !== (await getVisitorSlug())) {
      return NextResponse.json({ error: "只能修改自己的空间" }, { status: 403 });
    }
    if (!takeRateLimit(`avatar:${slug}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ error: "上传过于频繁" }, { status: 429 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "仅支持 JPG、PNG、WebP" }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "文件大小不能超过 5MB" }, { status: 400 });
    }

    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let image: ReturnType<typeof sharp>;
    try {
      image = sharp(buffer, { failOn: "error", limitInputPixels: MAX_PIXELS });
      const metadata = await image.metadata();
      if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_PIXELS) {
        return NextResponse.json({ error: "图片尺寸过大" }, { status: 400 });
      }
      if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format)) {
        return NextResponse.json({ error: "图片内容与格式不匹配" }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: "无法解析图片文件" }, { status: 400 });
    }

    const filename = `${slug}_${Date.now()}.webp`;
    const output = await image
      .rotate()
      .resize(512, 512, { fit: "cover", withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();
    await writeFile(join(uploadDir, filename), output, { flag: "wx" });

    const oldFiles = await readdir(uploadDir);
    await Promise.all(oldFiles
      .filter((name) => name.startsWith(`${slug}_`) && name !== filename)
      .map((name) => unlink(join(uploadDir, name)).catch(() => {})));

    return NextResponse.json({ url: avatarUploadPublicUrl(filename) });
  } catch (e) {
    return internalError("avatar:upload", e);
  }
}
