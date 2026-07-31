import type { Contest, PlatformId } from "../../domain";

export interface ReminderEntry {
  /** Stable key: `platform:contestId`. */
  key: string;
  platform: PlatformId;
  contestId: string;
  contestName: string;
  startsAt: string;
  /** When the notification should fire (ISO). */
  remindAt: string;
  url: string;
}

export interface ReminderPlanOptions {
  /** Minutes before the contest start to remind. */
  leadMinutes: number;
  /** Current time; entries whose remindAt is not in the future are dropped. */
  now: string | Date;
  /** When set, only contests whose key is in this set are planned. */
  favoriteKeys?: ReadonlySet<string>;
}

export interface ReminderMessage {
  title: string;
  body: string;
}

function toMs(value: string | Date): number {
  return typeof value === "string" ? Date.parse(value) : value.getTime();
}

/**
 * Build the upcoming reminder schedule from a contest list.
 *
 * Contests with invalid start times, reminders already in the past, and
 * duplicated `platform:id` keys are dropped. When `favoriteKeys` is provided
 * only favorited contests are planned. The result is sorted by `remindAt`
 * ascending so the first entry is always the next reminder to fire.
 */
export function buildReminderPlan(
  contests: Contest[],
  options: ReminderPlanOptions,
): ReminderEntry[] {
  const nowMs = toMs(options.now);
  const leadMs = Math.max(0, options.leadMinutes) * 60_000;
  if (Number.isNaN(nowMs)) return [];

  const seen = new Set<string>();
  const plan: ReminderEntry[] = [];

  for (const contest of contests) {
    const key = `${contest.platform}:${contest.id}`;
    if (seen.has(key)) continue;
    if (options.favoriteKeys && !options.favoriteKeys.has(key)) continue;

    const startMs = Date.parse(contest.startsAt);
    if (Number.isNaN(startMs)) continue;

    const remindMs = startMs - leadMs;
    if (remindMs <= nowMs) continue;

    seen.add(key);
    plan.push({
      key,
      platform: contest.platform,
      contestId: contest.id,
      contestName: contest.name,
      startsAt: contest.startsAt,
      remindAt: new Date(remindMs).toISOString(),
      url: contest.url,
    });
  }

  return plan.sort(
    (a, b) =>
      a.remindAt.localeCompare(b.remindAt) || a.key.localeCompare(b.key),
  );
}

/**
 * Milliseconds until the first reminder in the plan fires, or null when the
 * plan is empty. Entries already due return 0 (fire immediately) — the plan
 * builder normally excludes them, but the delay must stay non-negative even
 * if time passed between planning and scheduling.
 */
export function nextReminderDelayMs(
  plan: ReminderEntry[],
  now: string | Date,
): number | null {
  if (plan.length === 0) return null;
  const nowMs = toMs(now);
  if (Number.isNaN(nowMs)) return null;
  const firstMs = Date.parse(plan[0].remindAt);
  if (Number.isNaN(firstMs)) return null;
  return Math.max(0, firstMs - nowMs);
}

/** Human-readable notification content for a reminder entry. */
export function formatReminderMessage(entry: ReminderEntry): ReminderMessage {
  const start = new Date(entry.startsAt);
  const time = Number.isNaN(start.getTime())
    ? entry.startsAt
    : formatLocalDateTime(start);
  return {
    title: "比赛即将开始",
    body: `${entry.contestName} 将于 ${time} 开始，别忘了参加！`,
  };
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

/**
 * Local-time formatter with a fixed `YYYY-MM-DD HH:mm` shape, independent of the
 * runtime locale so the notification text is stable across machines.
 */
function formatLocalDateTime(date: Date): string {
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}
