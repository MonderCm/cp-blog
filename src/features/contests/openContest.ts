import type { Contest } from "../../domain";

/**
 * Only http/https URLs are allowed. Everything else (javascript:, data:,
 * file:, relative paths, malformed input) is rejected so a polluted or
 * malicious contest URL can never be opened.
 */
export function isSafeExternalUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === "http:" || url.protocol === "https:";
}

/**
 * Open an external contest link in a new browser tab via `window.open`
 * (noopener, noreferrer). Returns false when the URL is unsafe or the open
 * call was blocked; the caller should not assume success.
 */
export function openExternal(raw: string, host: unknown = globalThis): boolean {
  if (!isSafeExternalUrl(raw)) return false;
  return openInBrowser(raw, host);
}

function openInBrowser(raw: string, host: unknown): boolean {
  const open =
    host && typeof host === "object"
      ? (host as { open?: unknown }).open
      : undefined;
  if (typeof open !== "function") return false;
  try {
    const opened = (open as typeof window.open)(
      raw,
      "_blank",
      "noopener,noreferrer",
    );
    return opened !== null;
  } catch {
    return false;
  }
}

export function openContest(contest: Contest): boolean {
  return openExternal(contest.url);
}
