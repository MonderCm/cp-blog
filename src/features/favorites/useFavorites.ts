import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Contest, PlatformId } from "../../domain";
import { favoritesRepository } from "./favoritesRepository";

export const FAVORITES_QUERY_KEY = ["favorites"] as const;

export function favoriteKey(platform: PlatformId, contestId: string): string {
  return `${platform}:${contestId}`;
}

export function useFavorites() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: FAVORITES_QUERY_KEY,
    queryFn: () => favoritesRepository.list(),
    staleTime: Infinity,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: FAVORITES_QUERY_KEY });

  const saveMutation = useMutation({
    mutationFn: (contest: Contest) => favoritesRepository.save({ contest }),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: (identity: { platform: PlatformId; contestId: string }) =>
      favoritesRepository.remove(identity),
    onSuccess: invalidate,
  });

  const favorites = query.data ?? [];

  const favoriteKeys = useMemo(
    () => new Set(favorites.map((item) => favoriteKey(item.platform, item.id))),
    [favorites],
  );

  const isFavorite = (contest: Contest) =>
    favoriteKeys.has(favoriteKey(contest.platform, contest.id));

  const toggleFavorite = (contest: Contest) => {
    if (isFavorite(contest)) {
      removeMutation.mutate({
        platform: contest.platform,
        contestId: contest.id,
      });
    } else {
      saveMutation.mutate(contest);
    }
  };

  return {
    favorites,
    favoriteKeys,
    isFavorite,
    toggleFavorite,
    removeFavorite: (platform: PlatformId, contestId: string) =>
      removeMutation.mutate({ platform, contestId }),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isMutating: saveMutation.isPending || removeMutation.isPending,
    refetch: query.refetch,
  };
}
