import type { Contest, PlatformError, PlatformId } from "../../domain";

export type ContestPlatformStatus =
  "success" | "failed" | "not_configured" | "unsupported";

export interface ContestPlatformResult {
  platform: PlatformId;
  status: ContestPlatformStatus;
  contests: Contest[];
  error: PlatformError | null;
  syncedAt: string;
}

export interface ContestSyncResult {
  syncedAt: string;
  contests: Contest[];
  platforms: ContestPlatformResult[];
  hasAnySuccess: boolean;
  hasFailure: boolean;
}

export interface ContestDayGroup {
  date: string;
  contests: Contest[];
}
