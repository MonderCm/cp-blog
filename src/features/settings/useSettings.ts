import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { DEFAULT_APP_SETTINGS, type AppSettings } from "./model";
import { settingsRepository } from "./settingsRepository";

export const SETTINGS_QUERY_KEY = ["settings"] as const;

export type SettingsProducer = (current: AppSettings) => AppSettings;

export function useSettings() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: () => settingsRepository.get(),
    staleTime: Infinity,
  });

  const mutation = useMutation({
    mutationFn: (next: AppSettings) => settingsRepository.save(next),
    onSuccess: (_, next) => {
      queryClient.setQueryData(SETTINGS_QUERY_KEY, next);
    },
  });

  const update = (producer: SettingsProducer) => {
    const current = query.data ?? DEFAULT_APP_SETTINGS;
    mutation.mutate(producer(current));
  };

  return {
    settings: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error,
    isSaving: mutation.isPending,
    update,
  };
}
