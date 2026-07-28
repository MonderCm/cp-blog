import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { readFile, writeFile } from "fs/promises";
import { join } from "path";
import { isOfflineDevelopment } from "@/lib/runtime";
import { withTransientDatabaseRetry } from "@/lib/database-retry";
import { withDatabaseAvailabilityGuard } from "@/lib/database-availability";

/**
 * 多用户站点的用户资料(原 Profile 单例已并入 User 表)
 * slug 仅是公开 URL 标识,编辑权限由签名访问 cookie 决定。
 */
export interface UserProfile {
  slug: string;
  avatar: string;
  name: string;
  bio: string;
  signature: string;
  location: string;
  cfHandle: string;
  atcHandle: string;
  ncHandle: string;
}


/** 字段默认值——DB 不可达时回退 + SettingsModal placeholder */
export const PROFILE_FIELD_DEFAULTS: Omit<UserProfile, "slug"> = {
  avatar: "/uploads/avatars/default.svg",
  name: "anonymous",
  bio: "",
  signature: "代码改变世界",
  location: "",
  cfHandle: "",
  atcHandle: "",
  ncHandle: "",
};

const OFFLINE_PROFILE_PATH = join(process.cwd(), "profile-runtime.json");
const PROFILE_FIELDS = Object.keys(PROFILE_FIELD_DEFAULTS) as (keyof typeof PROFILE_FIELD_DEFAULTS)[];

interface OfflineProfileStore {
  version: 1;
  profiles: Record<string, UserProfile>;
}

let offlineProfileWrite = Promise.resolve();
const recentProfiles = new Map<string, UserProfile>();

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$|^[a-z0-9]$/;

/** slug 规则:1-32 字符,小写字母/数字/短横线,首尾不能是横线 */
export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

/** 随机 12 位公开 slug。 */
export function generateSlug(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(12);
  let slug = "";
  for (let i = 0; i < 12; i++) {
    slug += chars[bytes[i] % chars.length];
  }
  return slug;
}

/** 把任意字符串规范化成合法 slug,失败返回 null */
export function normalizeSlug(raw: string): string | null {
  const s = raw.trim().toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return s && isValidSlug(s) ? s : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeOfflineProfile(slug: string, value: unknown): UserProfile {
  const source = isRecord(value) ? value : {};
  const profile: UserProfile = { slug, ...PROFILE_FIELD_DEFAULTS };
  for (const field of PROFILE_FIELDS) {
    if (typeof source[field] === "string") profile[field] = source[field];
  }
  return profile;
}

async function readOfflineProfileStore(): Promise<OfflineProfileStore> {
  try {
    const parsed: unknown = JSON.parse(await readFile(OFFLINE_PROFILE_PATH, "utf-8"));
    const profiles: Record<string, UserProfile> = {};

    if (isRecord(parsed) && isRecord(parsed.profiles)) {
      for (const [slug, value] of Object.entries(parsed.profiles)) {
        if (isValidSlug(slug)) profiles[slug] = normalizeOfflineProfile(slug, value);
      }
    } else if (isRecord(parsed) && typeof parsed.slug === "string" && isValidSlug(parsed.slug)) {
      // 兼容早期单用户 profile-runtime.json。
      profiles[parsed.slug] = normalizeOfflineProfile(parsed.slug, parsed);
    }

    return { version: 1, profiles };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("[profile] failed to read offline profile store:", error);
    }
    return { version: 1, profiles: {} };
  }
}

async function getOfflineUserProfile(slug: string): Promise<UserProfile | null> {
  const store = await readOfflineProfileStore();
  return store.profiles[slug] ?? null;
}

/** 离线开发模式也真实落盘，避免账号资料只存在于当前浏览器缓存。 */
export async function saveOfflineUserProfile(profile: UserProfile): Promise<UserProfile> {
  const saved = normalizeOfflineProfile(profile.slug, profile);
  const write = offlineProfileWrite.catch(() => undefined).then(async () => {
    const store = await readOfflineProfileStore();
    store.profiles[saved.slug] = saved;
    await writeFile(OFFLINE_PROFILE_PATH, `${JSON.stringify(store, null, 2)}\n`, "utf-8");
  });
  offlineProfileWrite = write;
  await write;
  return saved;
}

export async function deleteOfflineUserProfile(slug: string): Promise<void> {
  const write = offlineProfileWrite.catch(() => undefined).then(async () => {
    const store = await readOfflineProfileStore();
    delete store.profiles[slug];
    await writeFile(OFFLINE_PROFILE_PATH, `${JSON.stringify(store, null, 2)}\n`, "utf-8");
  });
  offlineProfileWrite = write;
  await write;
}

/** 按 slug 读用户;不存在返回 null。开发环境优先使用已落盘资料，避免每次 SSR 都等待远程数据库探测。 */
export async function getUserBySlug(slug: string): Promise<UserProfile | null> {
  if (isOfflineDevelopment()) {
    return (await getOfflineUserProfile(slug)) ?? { slug, ...PROFILE_FIELD_DEFAULTS };
  }

  if (process.env.NODE_ENV === "development") {
    const local = recentProfiles.get(slug) ?? await getOfflineUserProfile(slug);
    if (local) return local;
  }

  try {
    const u = await withDatabaseAvailabilityGuard(() => withTransientDatabaseRetry(() => prisma.user.findUnique({
      where: { slug },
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
    }), 1, 0));
    if (!u) return null;
    const profile: UserProfile = {
      slug: u.slug,
      avatar: u.avatar,
      name: u.name,
      bio: u.bio,
      signature: u.signature,
      location: u.location,
      cfHandle: u.cfHandle,
      atcHandle: u.atcHandle,
      ncHandle: u.ncHandle,
    };
    recentProfiles.set(slug, profile);
    return profile;
  } catch (e) {
    console.warn(`[user] getUserBySlug(${slug}) failed:`, e);
    return recentProfiles.get(slug) ?? getOfflineUserProfile(slug);
  }
}
