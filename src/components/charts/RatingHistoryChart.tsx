import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { RatingPoint } from "@/domain";
import {
  buildRatingDomain,
  buildRatingSeries,
  type RatingSeriesPoint,
} from "@/features/ratings/ratingChart";

const monthFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "UTC",
  year: "2-digit",
  month: "numeric",
});

const dayFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

interface RatingHistoryChartProps {
  history: RatingPoint[];
  color?: string;
}

interface TooltipPayloadEntry {
  payload?: RatingSeriesPoint;
}

function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-sm">
      <p className="text-[var(--text-primary)]">Rating {point.rating}</p>
      {point.contestName ? (
        <p className="mt-1 max-w-[36ch] truncate text-[var(--text-secondary)]">
          {point.contestName}
        </p>
      ) : null}
      <p className="mt-1 text-[var(--text-tertiary)]">
        {dayFormatter.format(new Date(point.time))}
        {point.rank !== null ? ` · 排名 ${point.rank}` : ""}
      </p>
    </div>
  );
}

/**
 * A compact rating-over-time line chart for one platform. Renders nothing at
 * all when the history has no drawable points, so callers can include it
 * unconditionally.
 */
export function RatingHistoryChart({
  history,
  color = "var(--accent)",
}: RatingHistoryChartProps) {
  const series = useMemo(() => buildRatingSeries(history), [history]);
  const domain = useMemo(() => buildRatingDomain(series), [series]);

  if (series.length === 0) return null;

  return (
    <div className="mt-4 h-40 w-full" aria-label="Rating 历史曲线">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={series}
          margin={{ top: 4, right: 8, bottom: 0, left: -16 }}
        >
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="time"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(value: number) =>
              monthFormatter.format(new Date(value))
            }
            tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            domain={[domain.min, domain.max]}
            tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "var(--border-strong)" }} />
          <Line
            type="monotone"
            dataKey="rating"
            stroke={color}
            strokeWidth={2}
            dot={series.length <= 40 ? { r: 2.5, fill: color } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
