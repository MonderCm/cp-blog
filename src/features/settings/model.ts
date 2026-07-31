import type { PlatformId } from "../../domain";

export const SETTINGS_KEY = "app-settings-v1";

export interface PlatformSettings {
  enabled: boolean;
  handle: string;
}

export interface ReminderSettings {
  enabled: boolean;
  /** Minutes before a contest starts to notify. Clamped to [1, 1440]. */
  leadMinutes: number;
}

export interface AppSettings {
  schemaVersion: 1;
  platforms: Record<PlatformId, PlatformSettings>;
  contestLookaheadDays: 7 | 14 | 30;
  reminders: ReminderSettings;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  schemaVersion: 1,
  platforms: {
    codeforces: { enabled: true, handle: "" },
    atcoder: { enabled: true, handle: "" },
    nowcoder: { enabled: true, handle: "" },
  },
  contestLookaheadDays: 7,
  reminders: { enabled: false, leadMinutes: 15 },
};

export const MIN_LEAD_MINUTES = 1;
export const MAX_LEAD_MINUTES = 1440;

export function normalizeAppSettings(value: unknown): AppSettings {
  if (!value || typeof value !== "object")
    return structuredClone(DEFAULT_APP_SETTINGS);
  const candidate = value as Partial<AppSettings>;
  if (candidate.schemaVersion !== 1 || !candidate.platforms) {
    return structuredClone(DEFAULT_APP_SETTINGS);
  }

  const lookahead = candidate.contestLookaheadDays;
  const contestLookaheadDays =
    lookahead === 7 || lookahead === 14 || lookahead === 30 ? lookahead : 7;

  const platforms = Object.fromEntries(
    (["codeforces", "atcoder", "nowcoder"] as const).map((platform) => {
      const source = candidate.platforms?.[platform];
      return [
        platform,
        {
          enabled: typeof source?.enabled === "boolean" ? source.enabled : true,
          handle:
            typeof source?.handle === "string" ? source.handle.trim() : "",
        },
      ];
    }),
  ) as AppSettings["platforms"];

  const sourceReminders = candidate.reminders;
  const reminders: ReminderSettings = {
    enabled:
      typeof sourceReminders?.enabled === "boolean"
        ? sourceReminders.enabled
        : false,
    leadMinutes: normalizeLeadMinutes(sourceReminders?.leadMinutes),
  };

  return { schemaVersion: 1, platforms, contestLookaheadDays, reminders };
}

function normalizeLeadMinutes(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : Number(typeof value === "string" ? value : NaN);
  if (!Number.isFinite(parsed))
    return DEFAULT_APP_SETTINGS.reminders.leadMinutes;
  const rounded = Math.round(parsed);
  return Math.min(MAX_LEAD_MINUTES, Math.max(MIN_LEAD_MINUTES, rounded));
}
