import type { PlatformId } from "../../domain";

export const PLATFORM_LABELS: Record<PlatformId, string> = {
  codeforces: "Codeforces",
  atcoder: "AtCoder",
  nowcoder: "牛客",
};

const UTC = "UTC";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  year: "numeric",
  month: "long",
  day: "numeric",
});

const weekdayFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  weekday: "short",
});

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatContestDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatContestWeekday(iso: string): string {
  return weekdayFormatter.format(new Date(iso));
}

export function formatContestTime(iso: string): string {
  return timeFormatter.format(new Date(iso));
}

export function formatContestDateTime(iso: string): string {
  return `${formatContestDate(iso)} ${formatContestTime(iso)}`;
}

export function formatContestDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "时长未知";
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours} 小时 ${minutes} 分钟`;
  if (hours > 0) return `${hours} 小时`;
  return `${minutes} 分钟`;
}

export function formatSyncedAt(iso: string | null): string {
  if (!iso) return "尚未同步";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "尚未同步";
  return `最后同步：${new Intl.DateTimeFormat("zh-CN", {
    timeZone: UTC,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date)}`;
}
