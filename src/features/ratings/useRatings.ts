import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { PlatformId, RatingSummary } from "../../domain";
import type { PlatformAdapter } from "../../platforms/contracts";
import { platformAdapters } from "../../platforms/registry";
import { useSettings } from "../settings/useSettings";
import { mergeRatingResync } from "./ratingMerge";
import { syncRatings } from "./ratingSync";
import type { RatingPlatformResult, RatingSyncResult } from "./ratingSync";

export interface UseRatingsOptions {
  adapters?: Record<PlatformId, PlatformAdapter>;
}

export interface UseRatingsResult {
  ratings: RatingSummary[];
  platforms: RatingPlatformResult[];
  syncedAt: string | null;
  hasAnySuccess: boolean;
  hasFailure: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  /** Re-sync a single platform and merge it into the current result. */
  refetchPlatform: (platform: PlatformId) => Promise<void>;
}

/**
 * Aggregated rating data for the dashboard page, backed by a TanStack Query
 * cache. The platform set is derived from app settings (enabled platforms with
 * a non-empty handle); the query key is a stable fingerprint so unrelated
 * setting changes do not trigger a refetch.
 */
export function useRatings(options: UseRatingsOptions = {}): UseRatingsResult {
  const adapters = options.adapters ?? platformAdapters;
  const { settings } = useSettings();

  const { platformIds, handles, fingerprint } = useMemo(() => {
    const ids: PlatformId[] = [];
    const h: Partial<Record<PlatformId, string>> = {};
    const fp: string[] = [];
    if (settings) {
      for (const id of Object.keys(adapters) as PlatformId[]) {
        const config = settings.platforms[id];
        const enabled = config?.enabled ?? true;
        const handle = (config?.handle ?? "").trim();
        if (enabled && handle && adapters[id].supports("rating")) {
          ids.push(id);
          h[id] = handle;
          fp.push(`${id}:${handle}`);
        }
      }
    }
    fp.sort();
    return { platformIds: ids, handles: h, fingerprint: fp };
  }, [adapters, settings]);

  const queryClient = useQueryClient();
  const queryKey = useMemo(
    () => ["ratings", { platforms: fingerprint }] as const,
    [fingerprint],
  );

  const query = useQuery({
    queryKey,
    enabled: settings != null,
    staleTime: Infinity,
    queryFn: () =>
      syncRatings(
        platformIds.map((id) => adapters[id]),
        handles,
      ),
  });

  const refetchPlatform = async (platform: PlatformId) => {
    if (!platformIds.includes(platform)) return;
    const previous = queryClient.getQueryData<RatingSyncResult>(queryKey);
    if (!previous) {
      void query.refetch();
      return;
    }
    const partial = await syncRatings([adapters[platform]], handles);
    queryClient.setQueryData<RatingSyncResult>(
      queryKey,
      mergeRatingResync(previous, partial, platform),
    );
  };

  const data = query.data;
  const ratings = useMemo<RatingSummary[]>(() => {
    if (!data) return [];
    return data.platforms
      .filter(
        (p): p is RatingPlatformResult & { rating: RatingSummary } =>
          p.status === "success" && p.rating !== null,
      )
      .map((p) => p.rating);
  }, [data]);

  return {
    ratings,
    platforms: data?.platforms ?? [],
    syncedAt: data?.syncedAt ?? null,
    hasAnySuccess: data?.hasAnySuccess ?? false,
    hasFailure: data?.hasFailure ?? false,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
    refetchPlatform,
  };
}
