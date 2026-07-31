import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import type { PlatformId, Submission } from "../../domain";
import type { PlatformAdapter } from "../../platforms/contracts";
import { platformAdapters } from "../../platforms/registry";
import { useSettings } from "../settings/useSettings";
import { loadSubmissionCache, saveSubmissionCache } from "./submissionCache";
import {
  latestSubmittedAt,
  mergeSubmissions,
  syncSubmissions,
} from "./submissionSync";
import type { SubmissionPlatformResult } from "./submissionSync";

export interface UseSubmissionsOptions {
  adapters?: Record<PlatformId, PlatformAdapter>;
  storage?: Storage | null;
}

export interface UseSubmissionsResult {
  /** Locally merged, deduplicated submissions, newest first. */
  submissions: Submission[];
  platforms: SubmissionPlatformResult[];
  syncedAt: string | null;
  hasAnySuccess: boolean;
  hasFailure: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

function resolveStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

/**
 * Incremental submission sync backed by a local merged cache.
 *
 * Each sync uses the last known `submittedAt` per platform as the `since`
 * cursor, merges the fresh page into the cached list (deduplicated by
 * `platform:id`, incoming records win so verdicts can finalize), and persists
 * the merged list. A failed platform keeps its previously cached submissions
 * visible; re-running a sync never duplicates records.
 */
export function useSubmissions(
  options: UseSubmissionsOptions = {},
): UseSubmissionsResult {
  const adapters = options.adapters ?? platformAdapters;
  const storage =
    options.storage === undefined ? resolveStorage() : options.storage;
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
        if (enabled && handle && adapters[id].supports("submissions")) {
          ids.push(id);
          h[id] = handle;
          fp.push(`${id}:${handle}`);
        }
      }
    }
    fp.sort();
    return { platformIds: ids, handles: h, fingerprint: fp };
  }, [adapters, settings]);

  const query = useQuery({
    queryKey: ["submissions", { platforms: fingerprint }],
    enabled: settings != null,
    staleTime: Infinity,
    queryFn: async () => {
      const cached = storage ? loadSubmissionCache(storage) : null;
      const cachedSubmissions = cached?.submissions ?? [];

      const since: Partial<Record<PlatformId, string>> = {};
      for (const id of platformIds) {
        const cursor =
          cached?.cursors[id] ?? latestSubmittedAt(cachedSubmissions, id);
        if (cursor) since[id] = cursor;
      }

      const result = await syncSubmissions(
        platformIds.map((id) => adapters[id]),
        handles,
        { since },
      );

      const merged = mergeSubmissions(cachedSubmissions, result.submissions);

      if (storage && result.hasAnySuccess) {
        const cursors: Partial<Record<PlatformId, string>> = {
          ...cached?.cursors,
        };
        for (const entry of result.platforms) {
          if (entry.status !== "success") continue;
          const cursor = latestSubmittedAt(merged, entry.platform);
          if (cursor) cursors[entry.platform] = cursor;
        }
        saveSubmissionCache(storage, {
          submissions: merged,
          cursors,
          updatedAt: result.syncedAt,
        });
      }

      return { ...result, submissions: merged };
    },
  });

  const data = query.data;
  return {
    submissions: data?.submissions ?? [],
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
  };
}
