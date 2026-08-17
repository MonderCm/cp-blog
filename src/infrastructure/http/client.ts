import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

import type { PlatformError, PlatformId, Result } from "../../domain";
import { err, ok } from "../../domain";

export interface HttpClientOptions {
  timeoutMs?: number;
  retries?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  delay?: (milliseconds: number, signal?: AbortSignal) => Promise<void>;
}

export interface HttpRequestOptions extends RequestInit {
  platform: PlatformId;
  operation: string;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const LOCAL_WEB_PORTS = new Set(["1420", "1421"]);

type TauriWindow = Window & {
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: unknown;
};

const WEB_PROXY_ROUTES = [
  { origin: "https://atcoder.jp", prefix: "/__oj_proxy/atcoder" },
  { origin: "https://kenkoooo.com", prefix: "/__oj_proxy/kenkoooo" },
  { origin: "https://ac.nowcoder.com", prefix: "/__oj_proxy/nowcoder" },
] as const;

function retryAfterSeconds(response: Response): number | null {
  const value = response.headers.get("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(value);
  if (!Number.isFinite(date)) return null;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function errorFromResponse(
  response: Response,
  platform: PlatformId,
  operation: string,
): PlatformError {
  const code =
    response.status === 404
      ? "not_found"
      : response.status === 401 || response.status === 403
        ? "unauthorized"
        : response.status === 429
          ? "rate_limited"
          : "network";
  return {
    code,
    platform,
    operation,
    message: `${operation} returned HTTP ${response.status}`,
    retryable: RETRYABLE_STATUS.has(response.status),
    status: response.status,
    retryAfterSeconds: retryAfterSeconds(response),
    cause: null,
  };
}

function errorFromThrown(
  cause: unknown,
  platform: PlatformId,
  operation: string,
  timedOut: boolean,
  externallyCancelled: boolean,
): PlatformError {
  const code = timedOut
    ? "timeout"
    : externallyCancelled
      ? "cancelled"
      : "network";
  return {
    code,
    platform,
    operation,
    message:
      code === "timeout"
        ? `${operation} timed out`
        : code === "cancelled"
          ? `${operation} was cancelled`
          : `${operation} failed to reach the platform`,
    retryable: code === "timeout" || code === "network",
    status: null,
    retryAfterSeconds: null,
    cause,
  };
}

function defaultDelay(
  milliseconds: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const host = window as TauriWindow;
  return host.__TAURI_INTERNALS__ !== undefined || host.__TAURI__ !== undefined;
}

function isLocalWebServer(): boolean {
  if (typeof window === "undefined") return false;
  return (
    ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname) &&
    LOCAL_WEB_PORTS.has(window.location.port)
  );
}

function proxyUrl(url: string): string {
  if (!isLocalWebServer()) return url;
  const parsed = new URL(url, window.location.href);
  const route = WEB_PROXY_ROUTES.find((candidate) => {
    return parsed.origin === candidate.origin;
  });
  if (!route) return url;
  return `${window.location.origin}${route.prefix}${parsed.pathname}${parsed.search}`;
}

function proxyRequest(input: RequestInfo | URL): RequestInfo | URL {
  if (input instanceof Request) {
    return new Request(proxyUrl(input.url), input);
  }
  if (input instanceof URL) return proxyUrl(input.toString());
  return proxyUrl(input);
}

function resolveDefaultFetch(): typeof fetch {
  if (isTauriRuntime()) return tauriFetch;
  if (typeof window !== "undefined") {
    const browserFetch = window.fetch.bind(window);
    return (input, init) => browserFetch(proxyRequest(input), init);
  }
  return tauriFetch;
}

export class HttpClient {
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly delay: NonNullable<HttpClientOptions["delay"]>;

  constructor(options: HttpClientOptions = {}) {
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.retries = Math.min(Math.max(options.retries ?? 1, 0), 2);
    this.fetchImpl = options.fetchImpl ?? resolveDefaultFetch();
    this.delay = options.delay ?? defaultDelay;
  }

  async request(
    url: string,
    { platform, operation, signal, ...init }: HttpRequestOptions,
  ): Promise<Result<Response>> {
    for (let attempt = 0; attempt <= this.retries; attempt += 1) {
      const timeoutController = new AbortController();
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        timeoutController.abort(new DOMException("Timed out", "TimeoutError"));
      }, this.timeoutMs);
      const combinedSignal = signal
        ? AbortSignal.any([signal, timeoutController.signal])
        : timeoutController.signal;

      try {
        const response = await this.fetchImpl(url, {
          ...init,
          signal: combinedSignal,
        });
        if (response.ok) return ok(response);

        const platformError = errorFromResponse(response, platform, operation);
        if (!platformError.retryable || attempt === this.retries) {
          return err(platformError);
        }
        const waitMs = platformError.retryAfterSeconds
          ? platformError.retryAfterSeconds * 1000
          : 250 * 2 ** attempt;
        await this.delay(waitMs, signal ?? undefined);
      } catch (cause) {
        const platformError = errorFromThrown(
          cause,
          platform,
          operation,
          timedOut,
          Boolean(signal?.aborted),
        );
        if (!platformError.retryable || attempt === this.retries) {
          return err(platformError);
        }
        await this.delay(250 * 2 ** attempt, signal ?? undefined);
      } finally {
        clearTimeout(timeout);
      }
    }

    return err({
      code: "unknown",
      platform,
      operation,
      message: `${operation} exhausted without a result`,
      retryable: false,
      status: null,
      retryAfterSeconds: null,
      cause: null,
    });
  }
}
