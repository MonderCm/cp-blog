export interface ContentLengthCheck {
  ok: boolean;
  status?: 411 | 413;
  error?: string;
}

export function checkContentLength(
  value: string | null,
  maxBytes: number,
  requireLength = false,
): ContentLengthCheck {
  if (!value) {
    return requireLength
      ? { ok: false, status: 411, error: "请求必须提供 Content-Length" }
      : { ok: true };
  }
  if (!/^\d+$/.test(value)) {
    return { ok: false, status: 411, error: "Content-Length 不合法" };
  }
  const length = Number(value);
  if (!Number.isSafeInteger(length) || length < 0) {
    return { ok: false, status: 411, error: "Content-Length 不合法" };
  }
  if (length > maxBytes) {
    return { ok: false, status: 413, error: "请求内容过大" };
  }
  return { ok: true };
}
