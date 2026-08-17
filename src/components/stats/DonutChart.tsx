export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  /** 中心大数字。 */
  centerValue: string;
  /** 中心小字说明。 */
  centerLabel: string;
  ariaLabel: string;
}

const CX = 60;
const CY = 60;
const R = 48;
const STROKE_WIDTH = 14;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * 手写 SVG 圆环图（不依赖 recharts）：每个 segment 是一个 strokeDasharray
 * 描边的圆,按累计 offset 依次排开,整体 rotate(-90) 从 12 点方向起画。
 * 右侧为可滚动图例。所有 value<=0 的 segment 不渲染;全空则整体不渲染。
 */
export function DonutChart({
  segments,
  centerValue,
  centerLabel,
  ariaLabel,
}: DonutChartProps) {
  const visible = segments.filter((segment) => segment.value > 0);
  if (visible.length === 0) return null;

  const total = visible.reduce((sum, segment) => sum + segment.value, 0);
  // 预计算每段的弧长与累计 offset,避免渲染中累加外部变量。
  const arcs = visible.reduce<(DonutSegment & { len: number; offset: number })[]>(
    (acc, segment) => {
      const prev = acc[acc.length - 1];
      const offset = prev ? prev.offset + prev.len : 0;
      acc.push({
        ...segment,
        len: (segment.value / total) * CIRCUMFERENCE,
        offset,
      });
      return acc;
    },
    [],
  );

  return (
    <div className="flex items-center gap-4" role="img" aria-label={ariaLabel}>
      <svg width={120} height={120} viewBox="0 0 120 120" className="shrink-0">
        <circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="var(--surface-muted)"
          strokeWidth={STROKE_WIDTH}
        />
        {arcs.map((arc) => {
          const pct = Math.round((arc.value / total) * 100);
          return (
            <circle
              key={arc.label}
              cx={CX}
              cy={CY}
              r={R}
              fill="none"
              stroke={arc.color}
              strokeWidth={STROKE_WIDTH}
              strokeDasharray={`${arc.len} ${CIRCUMFERENCE - arc.len}`}
              strokeDashoffset={-arc.offset}
              transform={`rotate(-90 ${CX} ${CY})`}
            >
              <title>{`${arc.label} · ${arc.value} (${pct}%)`}</title>
            </circle>
          );
        })}
        <text
          x={CX}
          y={CY - 2}
          textAnchor="middle"
          fill="var(--text-primary)"
          className="text-base font-semibold tabular-nums"
        >
          {centerValue}
        </text>
        <text
          x={CX}
          y={CY + 14}
          textAnchor="middle"
          fill="var(--text-tertiary)"
          fontSize={9}
        >
          {centerLabel}
        </text>
      </svg>

      <ul className="max-h-36 min-w-0 flex-1 space-y-1 overflow-y-auto pr-1">
        {visible.map((segment) => {
          const pct = ((segment.value / total) * 100).toFixed(1);
          return (
            <li
              key={segment.label}
              className="flex items-center gap-2 text-xs"
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ background: segment.color }}
              />
              <span
                className="flex-1 truncate text-secondary"
                title={segment.label}
              >
                {segment.label}
              </span>
              <span className="tabular-nums text-tertiary">{segment.value}</span>
              <span className="w-10 text-right tabular-nums text-tertiary">
                {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
