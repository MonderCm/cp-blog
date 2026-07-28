import { NextRequest, NextResponse } from "next/server";
import { checkContentLength } from "@/lib/content-length";

export type { ContentLengthCheck } from "@/lib/content-length";

export function rejectInvalidContentLength(
  request: Request,
  maxBytes: number,
  requireLength = false,
): NextResponse | null {
  const result = checkContentLength(request.headers.get("content-length"), maxBytes, requireLength);
  return result.ok
    ? null
    : NextResponse.json({ error: result.error }, { status: result.status });
}

export function rejectCrossOriginMutation(request: NextRequest): NextResponse | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;

  try {
    const originUrl = new URL(origin);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const requestHost = forwardedHost || request.headers.get("host") || request.nextUrl.host;
    if (originUrl.host === requestHost) return null;
  } catch {
    return NextResponse.json({ error: "请求来源不合法" }, { status: 403 });
  }

  return NextResponse.json({ error: "拒绝跨站写请求" }, { status: 403 });
}
