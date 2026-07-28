import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import { isValidSlug } from "@/lib/profile";

/**
 * 访问凭证使用 HMAC 签名，公开 slug 本身不再能充当所有权证明。
 */
export const VISITOR_COOKIE = "visitor_session";

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not configured");
  return "cp-blog-development-only-session-secret";
}

function signature(slug: string): string {
  return createHmac("sha256", sessionSecret()).update(`v1:${slug}`).digest("base64url");
}

export function createVisitorSession(slug: string): string {
  if (!isValidSlug(slug)) throw new Error("invalid visitor slug");
  return `v1.${slug}.${signature(slug)}`;
}

/** 当前请求的访客 slug;cookie 缺失或非法返回 "" */
export async function getVisitorSlug(): Promise<string> {
  const store = await cookies();
  const value = store.get(VISITOR_COOKIE)?.value ?? "";
  const [version, slug, supplied] = value.split(".");
  if (version !== "v1" || !isValidSlug(slug || "") || !supplied) return "";
  const expected = signature(slug);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? slug : "";
}
