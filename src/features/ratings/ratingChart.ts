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

export interface RatingDomain {
  min: number;
  max: number;
}

/**
 * A padded y-axis domain so the curve never touches the chart edges. Uses at
 * least `minPadding` of headroom and rounds outward to `step` boundaries.
 */
export function buildRatingDomain(
  series: RatingSeriesPoint[],
  step = 100,
  minPadding = 50,
): RatingDomain {
  if (series.length === 0) return { min: 0, max: step };
  let low = Infinity;
  let high = -Infinity;
  for (const point of series) {
    if (point.rating < low) low = point.rating;
    if (point.rating > high) high = point.rating;
  }
  const min = Math.floor((low - minPadding) / step) * step;
  const max = Math.ceil((high + minPadding) / step) * step;
  return { min: Math.max(0, min), max };
}

/**
 * True when the platform has enough points to draw a meaningful curve. A
 * single contest still renders as a dot-only chart, zero points renders
 * nothing.
 */
export function hasDrawableHistory(summary: RatingSummary): boolean {
  return buildRatingSeries(summary.history).length > 0;
}
