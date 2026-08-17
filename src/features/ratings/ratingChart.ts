import type { RatingPoint, RatingSummary } from "../../domain";

export interface RatingSeriesPoint {
  /** Epoch milliseconds, used as the numeric x-axis value. */
  time: number;
  rating: number;
  occurredAt: string;
  contestName: string | null;
  rank: number | null;
}

/**
 * Convert a rating history into a chart-ready series: invalid dates and
 * non-finite ratings are dropped, points are sorted ascending by time, and
 * duplicate timestamps keep the last occurrence.
 */
export function buildRatingSeries(history: RatingPoint[]): RatingSeriesPoint[] {
  const byTime = new Map<number, RatingSeriesPoint>();
  for (const point of history) {
    const time = Date.parse(point.occurredAt);
    if (Number.isNaN(time)) continue;
    if (typeof point.rating !== "number" || !Number.isFinite(point.rating)) {
      continue;
    }
    byTime.set(time, {
      time,
      rating: point.rating,
      occurredAt: point.occurredAt,
      contestName: point.contestName,
      rank: point.rank,
    });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

/**
 * True when the platform has enough points to draw a meaningful curve. A
 * single contest still renders as a dot-only chart, zero points renders
 * nothing.
 */
export function hasDrawableHistory(summary: RatingSummary): boolean {
  return buildRatingSeries(summary.history).length > 0;
}
