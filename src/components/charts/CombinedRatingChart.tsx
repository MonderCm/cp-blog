import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { PlatformId, RatingSummary } from "@/domain";
import { THEME_META } from "@/app/theme";
import { useTheme } from "@/app/useTheme";
import { openExternal } from "@/features/contests/openContest";
import {
  CF_BANDS,
  computeMonthTicks,
  computeYDomainMax,
  formatTimeTick,
  getCfBandColor,
  mergeRatingSeries,
  type CombinedRatingPoint,
} from "@/features/ratings/combinedRatingChart";

export const PLATFORM_SERIES: {
  platform: PlatformId;
  label: string;
  color: string;
}[] = [
  { platform: "codeforces", label: "Codeforces", color: "#6366f1" },
  { platform: "atcoder", label: "AtCoder", color: "#10b981" },
  { platform: "nowcoder", label: "牛客", color: "#f59e0b" },
];

/* SVG fill 里 var() 在部分渲染器不可靠,按主题传入与 index.css 一致的计算值。 */
const SURFACE_HEX = { light: "#ffffff", dark: "#151817" } as const;

const dayFormatter = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "UTC",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

interface DotProps {
  cx?: number;
  cy?: number;
  payload?: CombinedRatingPoint;
}

/* CF 官网样式条件圆点:只在该平台真实参赛的时间点渲染,有链接时可点击。 */
function makeDot(platform: PlatformId, color: string, fill: string) {
  function RatingDot({ cx, cy, payload }: DotProps) {
    const event = payload?.events[platform];
    if (!event || cx == null || cy == null) return <g />;
    const url = event.contestUrl;
    return (
      <circle
        cx={cx}
        cy={cy}
        r={2.5}
        fill={fill}
        stroke={color}
        strokeWidth={1.2}
        style={url ? { cursor: "pointer", pointerEvents: "auto" } : undefined}
        onClick={url ? () => openExternal(url) : undefined}
      >
        <title>
          {url ? "点击查看比赛" : dayFormatter.format(new Date(payload.time))}
        </title>
      </circle>
    );
  }
  RatingDot.displayName = `RatingDot(${platform})`;
  return RatingDot;
}

/* 段位下边界刻度,颜色取该段位色(与 CF 官网一致)。 */
function BandTick({
  x,
  y,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value: number };
}) {
  const value = payload?.value ?? 0;
  if (value === 0) return <g />;
  return (
    <text
      x={x}
      y={y}
      textAnchor="end"
      dominantBaseline="central"
      fontSize={10}
      fontWeight={600}
      fill={getCfBandColor(value)}
    >
      {value}
    </text>
  );
}

interface TooltipPayloadEntry {
  payload?: CombinedRatingPoint;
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
  const eventEntries = PLATFORM_SERIES.filter(
    ({ platform }) => point.events[platform]?.contestName,
  );
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs shadow-md">
      <p className="text-[var(--text-secondary)]">
        {dayFormatter.format(new Date(point.time))}
      </p>
      {eventEntries.map(({ platform, color }) => (
        <p
          key={platform}
          className="mt-1 max-w-[360px] font-medium break-words whitespace-normal text-[var(--text-primary)]"
          style={{ borderLeft: `2px solid ${color}`, paddingLeft: 6 }}
        >
          {point.events[platform]?.contestName}
        </p>
      ))}
      {PLATFORM_SERIES.map(({ platform, label, color }) => {
        const rating = point[platform];
        if (rating === null) return null;
        const event = point.events[platform];
        return (
          <p key={platform} className="mt-1.5 flex items-center gap-2">
            <span style={{ color }}>{label}</span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {rating}
            </span>
            {event && event.delta !== null && event.delta !== 0 ? (
              <span className="text-[var(--text-tertiary)]">
                ({event.delta > 0 ? "+" : "−"}
                {Math.abs(event.delta)})
              </span>
            ) : null}
          </p>
        );
      })}
    </div>
  );
}

interface CombinedRatingChartProps {
  summaries: RatingSummary[];
}

/**
 * 三平台 rating 合并曲线,CF 官网样式:段位色带背景、段位色 Y 轴刻度、
 * 白心彩边圆点(点击打开比赛)、连续月份时间轴。无可绘制数据时不渲染。
 */
export function CombinedRatingChart({ summaries }: CombinedRatingChartProps) {
  const { theme } = useTheme();
  const points = useMemo(() => mergeRatingSeries(summaries), [summaries]);
  const { ticks, yearly } = useMemo(
    () => computeMonthTicks(points.map((point) => point.time)),
    [points],
  );
  const domainMax = useMemo(() => computeYDomainMax(points), [points]);

  const dark = THEME_META[theme].mode === "dark";
  const bandOpacity = dark ? 0.28 : 0.5;
  const surfaceFill = SURFACE_HEX[dark ? "dark" : "light"];

  const chart = useMemo(() => {
    if (points.length === 0) return null;
    const firstTime = points[0].time;
    const lastTime = points[points.length - 1].time;
    const xDomain: [number, number] = [
      Math.min(ticks[0] ?? firstTime, firstTime),
      lastTime,
    ];
    return (
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 560, height: 300 }}
      >
        <LineChart data={points} margin={{ top: 12, right: 8, bottom: 0, left: -4 }}>
          <XAxis
            dataKey="time"
            type="number"
            scale="time"
            domain={xDomain}
            ticks={ticks}
            tickFormatter={(value: number) => formatTimeTick(value, yearly)}
            tick={{ fill: "var(--text-tertiary)", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            domain={[0, domainMax]}
            ticks={CF_BANDS.map((band) => band.lo).filter(
              (value) => value <= domainMax,
            )}
            tick={<BandTick />}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
          {CF_BANDS.filter((band) => band.lo < domainMax).map((band) => (
            <ReferenceArea
              key={band.lo}
              y1={band.lo}
              y2={Math.min(band.hi, domainMax)}
              fill={band.color}
              fillOpacity={bandOpacity}
              label={{
                value: band.name,
                position: "insideTopRight",
                fontSize: 9,
                fill: "var(--text-tertiary)",
                opacity: 0.8,
                dx: -4,
                dy: 2,
              }}
            />
          ))}
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: "var(--border-strong)" }}
          />
          {PLATFORM_SERIES.map(({ platform, color }) => (
            <Line
              key={platform}
              type="linear"
              dataKey={platform}
              stroke={color}
              strokeWidth={1.5}
              dot={makeDot(platform, color, surfaceFill)}
              activeDot={false}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }, [points, ticks, yearly, domainMax, bandOpacity, surfaceFill]);

  if (!chart) return null;

  return (
    <div aria-label="三平台 Rating 合并曲线">
      <div className="flex flex-wrap items-center gap-4">
        {PLATFORM_SERIES.map(({ platform, label, color }) => (
          <span
            key={platform}
            className="flex items-center gap-1.5 text-xs text-[var(--text-tertiary)]"
          >
            <span
              className="inline-block h-0.5 w-2.5 rounded-full"
              style={{ background: color }}
            />
            {label}
          </span>
        ))}
      </div>
      <div className="mt-2 h-72 w-full sm:h-80">{chart}</div>
    </div>
  );
}
