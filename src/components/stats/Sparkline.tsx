import { useId } from "react";

interface SparklineProps {
  values: number[];
  className?: string;
  ariaLabel?: string;
}

/**
 * 手写 SVG 迷你面积折线图:纯展示,纵轴自适应数据范围,横轴均匀取点。
 * 渐变 id 经 useId 隔离,多实例不冲突;数据点不足两个不渲染。
 */
export function Sparkline({ values, className, ariaLabel }: SparklineProps) {
  const gradientId = useId();
  if (values.length < 2) return null;

  const width = 200;
  const height = 60;
  const pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max > min ? max - min : 1;
  const step = width / (values.length - 1);
  const points = values.map((value, index) => {
    const x = index * step;
    const y = pad + (1 - (value - min) / span) * (height - pad * 2);
    return { x, y };
  });
  const line = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`)
    .join(" ");
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox="0 0 200 60"
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r="3" fill="var(--accent)" />
    </svg>
  );
}
