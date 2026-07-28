import { NextResponse } from "next/server";

export function internalError(scope: string, error: unknown) {
  console.error(`[${scope}]`, error);
  return NextResponse.json(
    { error: "服务器暂时无法处理请求" },
    { status: 500 },
  );
}
