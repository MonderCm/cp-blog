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

interface TauriInternals {
  invoke: (
    command: string,
    payload?: Record<string, unknown>,
  ) => Promise<unknown>;
}

/**
 * Returns the Tauri IPC bridge when running inside the desktop shell, or null
 * in a plain browser (Vite dev / web preview).
 */
function resolveTauriInternals(host: unknown): TauriInternals | null {
  if (!host || typeof host !== "object") return null;
  const candidate = (host as Record<string, unknown>)["__TAURI_INTERNALS__"];
  if (!candidate || typeof candidate !== "object") return null;
  const invoke = (candidate as Record<string, unknown>)["invoke"];
  if (typeof invoke !== "function") return null;
  return { invoke: invoke.bind(candidate) as TauriInternals["invoke"] };
}

/**
 * Open an external contest link. Inside the Tauri shell the opener plugin is
 * used so the link opens in the real system browser; in a plain browser we
 * fall back to `window.open`. Returns false when the URL is unsafe or every
 * open path was blocked; the caller should not assume success.
 *
 * Note: the desktop path requires the Rust side to register
 * `tauri-plugin-opener` with an `opener:allow-open-url` capability. Until the
 * Tauri build is verified (P1-02), the browser fallback keeps behaviour
 * identical and equally safe.
 */
export function openExternal(raw: string, host: unknown = globalThis): boolean {
  if (!isSafeExternalUrl(raw)) return false;

  const tauri = resolveTauriInternals(host);
  if (tauri) {
    try {
      void tauri.invoke("plugin:opener|open_url", { url: raw }).catch(() => {
        openInBrowser(raw, host);
      });
      return true;
    } catch {
      return openInBrowser(raw, host);
    }
  }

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
