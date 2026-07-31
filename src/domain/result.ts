import type { PlatformId } from "./platform";

export type PlatformErrorCode =
  | "not_configured"
  | "not_found"
  | "unsupported"
  | "timeout"
  | "network"
  | "rate_limited"
  | "unauthorized"
  | "invalid_response"
  | "cancelled"
  | "unknown";

export interface PlatformError {
  code: PlatformErrorCode;
  platform: PlatformId;
  operation: string;
  message: string;
  retryable: boolean;
  status: number | null;
  retryAfterSeconds: number | null;
  cause: unknown;
}

export type Result<T> =
  { ok: true; value: T } | { ok: false; error: PlatformError };

export type SyncSource = "network" | "cache";

export interface SyncSuccess<T> {
  platform: PlatformId;
  ok: true;
  data: T;
  source: SyncSource;
  syncedAt: string;
  stale: boolean;
}

export interface SyncFailure<T> {
  platform: PlatformId;
  ok: false;
  error: PlatformError;
  cachedData: T | null;
  cachedAt: string | null;
}

export type SyncResult<T> = SyncSuccess<T> | SyncFailure<T>;

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T = never>(error: PlatformError): Result<T> {
  return { ok: false, error };
}
