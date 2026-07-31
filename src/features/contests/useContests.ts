import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { PlatformId } from "../../domain";
import type { PlatformAdapter } from "../../platforms/contracts";
import { platformAdapters } from "../../platforms/registry";
import { useSettings } from "../settings/useSettings";
import {
  applyCacheFallback,
  loadContestCache,
  saveContestCache,
  type ContestSyncView,
} from "./contestCache";
import { mergePlatformResync } from "./contestMerge";
import {
  groupContestsByDate,
  lookaheadRange,
  syncContests,
} from "./contestSync";
import type {
  ContestDayGroup,
  ContestPlatformResult,
  ContestSyncResult,
} from "./types";

export interface UseContestsOptions {
  adapters?: Record<PlatformId, PlatformAdapter>;
  storage?: Storage | null;
}

export interface UseContestsResult {
  contests: ContestSyncResult["contests"];
  groups: ContestDayGroup[];
  platforms: ContestPlatformResult[];
  syncedAt: string | null;
  hasAnySuccess: boolean;
  hasFailure: boolean;
  fromCache: boolean;
  cachedSyncedAt: string | null;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  /** Re-sync a single platform and merge it into the current result. */
  refetchPlatform: (platform: PlatformId) => Promise<void>;
}

function resolveStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Aggregated contest data for the contests page, backed by a TanStack Query
 * cache. The window and platform set are derived from app settings; the query
 * key is stable so unrelated setting changes do not trigger a refetch.
 *
 * Offline resilience: every sync with at least one success is persisted to
 * local storage; when a later sync fails on every platform, the last
 * successful contests are shown instead (flagged `fromCache`) while the fresh
 * per-platform failure details stay visible for the retry UI.
 */
export function useContests(
  options: UseContestsOptions = {},
): UseContestsResult {
  const adapters = options.adapters ?? platformAdapters;
  const storage =
    options.storage === undefined ? resolveStorage() : options.storage;
  const { settings, isLoading: settingsLoading } = useSettings();
  const lookahead = settings?.contestLookaheadDays ?? 7;

  const { from, to } = useMemo(() => lookaheadRange(lookahead), [lookahead]);

  const platformIds = useMemo(
    () =>
      (Object.keys(adapters) as PlatformId[]).filter(
        (id) =>
          (settings?.platforms[id]?.enabled ?? true) &&
          adapters[id].supports("contests"),
      ),
    [adapters, settings?.platforms],
  );

  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => ["contests", { from, to, platforms: platformIds }] as const,
    [from, to, platformIds],
  );

  const query = useQuery({
    queryKey,
    enabled: settings != null,
    staleTime: Infinity,
    queryFn: async () => {
      const result = await syncContests(
        platformIds.map((id) => adapters[id]),
        { from, to },
      );
      if (storage) {
        if (result.hasAnySuccess) saveContestCache(storage, result);
        return applyCacheFallback(result, loadContestCache(storage));
      }
      return applyCacheFallback(result, null);
    },
  });

  const refetchPlatform = async (platform: PlatformId) => {
    if (!platformIds.includes(platform)) return;
    const previous = queryClient.getQueryData<ContestSyncView>(queryKey);
    if (!previous) {
      void query.refetch();
      return;
    }
    const partial = await syncContests([adapters[platform]], { from, to });
    const merged = mergePlatformResync(previous, partial, platform);
    if (storage && merged.hasAnySuccess) saveContestCache(storage, merged);
    queryClient.setQueryData<ContestSyncView>(queryKey, {
      ...merged,
      fromCache: false,
      cachedSyncedAt: null,
    });
  };

  const data = query.data;
  return {
    contests: data?.contests ?? [],
    groups: data ? groupContestsByDate(data.contests) : [],
    platforms: data?.platforms ?? [],
    syncedAt: data?.syncedAt ?? null,
    hasAnySuccess: data?.hasAnySuccess ?? false,
    hasFailure: data?.hasFailure ?? false,
    fromCache: data?.fromCache ?? false,
    cachedSyncedAt: data?.cachedSyncedAt ?? null,
    isLoading: settingsLoading || query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
    refetchPlatform,
  };
}
