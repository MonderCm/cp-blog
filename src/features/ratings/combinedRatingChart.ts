import type { PlatformId, RatingSummary } from "../../domain";
import { buildRatingSeries } from "./ratingChart";

/** CF 官方段位色阶,与 codeforces.com rating graph 一致。 */
export interface RatingBand {
  lo: number;
  hi: number;
  color: string;
  name: string;
}

export const CF_BANDS: RatingBand[] = [
  { lo: 0, hi: 1200, color: "#cccccc", name: "Newbie" },
  { lo: 1200, hi: 1400, color: "#77ff77", name: "Pupil" },
  { lo: 1400, hi: 1600, color: "#77ddbb", name: "Specialist" },
  { lo: 1600, hi: 1900, color: "#aaaaff", name: "Expert" },
  { lo: 1900, hi: 2100, color: "#ff88ff", name: "Candidate Master" },
  { lo: 2100, hi: 2300, color: "#ffcc88", name: "Master" },
  { lo: 2300, hi: 2400, color: "#ffbb55", name: "International Master" },
  { lo: 2400, hi: 2600, color: "#ff7777", name: "Grandmaster" },
  { lo: 2600, hi: 3000, color: "#ff3333", name: "International Grandmaster" },
  { lo: 3000, hi: 5000, color: "#aa0000", name: "Legendary Grandmaster" },
];

export function getCfBandColor(rating: number): string {
  for (const band of CF_BANDS) {
    if (rating < band.hi) return band.color;
  }
  return CF_BANDS[CF_BANDS.length - 1].color;
}

/** 比赛详情页地址;牛客的 rating 历史没有比赛 ID,返回 null。 */
export function buildContestUrl(
  platform: PlatformId,
  contestId: string | null,
): string | null {
  if (contestId === null || contestId === "") return null;
  switch (platform) {
    case "codeforces":
      return `https://codeforces.com/contest/${contestId}`;
    case "atcoder":
      return `https://atcoder.jp/contests/${contestId}`;
    case "nowcoder":
      return null;
  }
}

export interface CombinedRatingEvent {
  rating: number;
  /** 相对该平台上一场比赛的变化;首场为 null。 */
  delta: number | null;
  contestName: string | null;
  contestUrl: string | null;
  rank: number | null;
}

export interface CombinedRatingPoint {
  /** Epoch milliseconds, x 轴数值。 */
  time: number;
  codeforces: number | null;
  atcoder: number | null;
  nowcoder: number | null;
  /** 仅在该时间点真实参赛的平台出现,驱动图上的条件圆点。 */
  events: Partial<Record<PlatformId, CombinedRatingEvent>>;
}

/**
 * 把多个平台的 rating 历史合并成一条按时间排序的序列:时间取并集,
 * 无比赛的平台沿用上一次 rating(前向填充),首场之前为 null。
 */
export function mergeRatingSeries(
  summaries: RatingSummary[],
): CombinedRatingPoint[] {
  const eventMaps = new Map<PlatformId, Map<number, CombinedRatingEvent>>();
  const times = new Set<number>();

  for (const summary of summaries) {
    const platform = summary.identity.platform;
    const series = buildRatingSeries(summary.history);
    const byContestId = new Map(
      summary.history.map((point) => [
        Date.parse(point.occurredAt),
        point.contestId,
      ]),
    );
    const events = new Map<number, CombinedRatingEvent>();
    let previous: number | null = null;
    for (const point of series) {
      events.set(point.time, {
        rating: point.rating,
        delta: previous === null ? null : point.rating - previous,
        contestName: point.contestName,
        contestUrl: buildContestUrl(
          platform,
          byContestId.get(point.time) ?? null,
        ),
        rank: point.rank,
      });
      previous = point.rating;
      times.add(point.time);
    }
    if (events.size > 0) eventMaps.set(platform, events);
  }

  const sortedTimes = [...times].sort((a, b) => a - b);
  const last: Record<PlatformId, number | null> = {
    codeforces: null,
    atcoder: null,
    nowcoder: null,
  };
  const points: CombinedRatingPoint[] = [];
  for (const time of sortedTimes) {
    const events: CombinedRatingPoint["events"] = {};
    for (const [platform, map] of eventMaps) {
      const event = map.get(time);
      if (event) {
        events[platform] = event;
        last[platform] = event.rating;
      }
    }
    points.push({
      time,
      codeforces: last.codeforces,
      atcoder: last.atcoder,
      nowcoder: last.nowcoder,
      events,
    });
  }
  return points;
}

const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export interface TimeTicks {
  /** 落在月份/年份边界上的时间戳(UTC)。 */
  ticks: number[];
  /** 跨度超过两年时按年打刻度。 */
  yearly: boolean;
}

/** CF 式连续时间轴刻度:短于两年每两个月一个,更长则每年一个。 */
export function computeMonthTicks(times: number[]): TimeTicks {
  if (times.length === 0) return { ticks: [], yearly: false };
  let min = Infinity;
  let max = -Infinity;
  for (const time of times) {
    if (time < min) min = time;
    if (time > max) max = time;
  }
  const first = new Date(min);
  const last = new Date(max);
  const firstYear = first.getUTCFullYear();
  const firstMonth = first.getUTCMonth();
  const lastYear = last.getUTCFullYear();
  const lastMonth = last.getUTCMonth();
  const spanMonths = (lastYear - firstYear) * 12 + (lastMonth - firstMonth) + 1;

  const ticks: number[] = [];
  if (spanMonths <= 24) {
    for (let year = firstYear; year <= lastYear; year++) {
      for (let month = 0; month < 12; month += 2) {
        if (year === firstYear && month < firstMonth) continue;
        if (year === lastYear && month > lastMonth) continue;
        ticks.push(Date.UTC(year, month, 1));
      }
    }
    return { ticks, yearly: false };
  }
  for (let year = firstYear; year <= lastYear; year++) {
    ticks.push(Date.UTC(year, 0, 1));
  }
  return { ticks, yearly: true };
}

/** CF 官网同款刻度文案:"Mar 2026" 或年份。 */
export function formatTimeTick(time: number, yearly: boolean): string {
  const date = new Date(time);
  const year = date.getUTCFullYear();
  if (yearly) return String(year);
  return `${MONTHS_EN[date.getUTCMonth()]} ${year}`;
}

/**
 * Y 轴上限:取三平台最高分所在段位的上一档边界,低分用户不被压扁,
 * 上限 4000;Y 轴下限恒为 0(与 CF 官网一致)。
 */
export function computeYDomainMax(points: CombinedRatingPoint[]): number {
  let peak = 0;
  for (const point of points) {
    for (const value of [point.codeforces, point.atcoder, point.nowcoder]) {
      if (value !== null && value > peak) peak = value;
    }
  }
  const index = CF_BANDS.findIndex((band) => peak < band.hi);
  const next = CF_BANDS[Math.min(index + 1, CF_BANDS.length - 1)];
  return Math.min(next.hi, 4000);
}
