import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { DifficultyBucketStat } from "@/features/submissions/submissionStats";

interface DifficultyBarChartProps {
  data: DifficultyBucketStat[];
}

/* CF 段位色,按桶难度上色(与官网 rating graph 一致)。 */
function getBucketColor(r: number): string {
  if (r < 1200) return "#aaaaaa";
  if (r < 1400) return "#77dd77";
  if (r < 1600) return "#77ddbb";
  if (r < 1900) return "#7799ff";
  if (r < 2100) return "#cc88ff";
  if (r < 2300) return "#ffcc88";
  if (r < 2400) return "#ffbb55";
  if (r < 2600) return "#ff7777";
  if (r < 3000) return "#ff3333";
  return "#aa0000";
}

const ATTEMPTED_COLOR = "#f9c4d0";

function DifficultyTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number | string }[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const solved = Number(
    payload.find((entry) => entry.dataKey === "solved")?.value ?? 0,
  );
  const attempted = Number(
    payload.find((entry) => entry.dataKey === "attempted")?.value ?? 0,
  );
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="text-tertiary">难度 {label}</p>
      <p className="mt-1 flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-sm"
          style={{ background: getBucketColor(Number(label)) }}
        />
        <span className="text-secondary">Solved</span>
        <span className="ml-auto font-semibold tabular-nums text-primary">
          {solved}
        </span>
      </p>
      {attempted > 0 ? (
        <p className="mt-0.5 flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-sm"
            style={{ background: ATTEMPTED_COLOR }}
          />
          <span className="text-secondary">Attempted</span>
          <span className="ml-auto tabular-nums text-primary">{attempted}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * 题目难度分布(CF Practice 样式):100 分一桶的竖向堆叠柱状图,Solved
 * 按段位配色,未 AC 的 Attempted 以粉色叠在顶部。空数据不渲染。
 */
export function DifficultyBarChart({ data }: DifficultyBarChartProps) {
  if (data.length === 0) return null;

  return (
    <div>
      <div className="flex gap-3 text-xs text-tertiary">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-sm"
            style={{ background: "#aaaaaa" }}
          />
          已解决
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-sm"
            style={{ background: ATTEMPTED_COLOR }}
          />
          尝试过
        </span>
      </div>
      <div className="mt-2 h-52 w-full">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 540, height: 208 }}
        >
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
            barCategoryGap="12%"
          >
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="bucket"
              interval={0}
              tick={{ fontSize: 9, fill: "var(--text-tertiary)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--text-tertiary)" }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              content={<DifficultyTooltip />}
              cursor={{ fill: "var(--surface-hover)" }}
            />
            <Bar dataKey="solved" stackId="d" isAnimationActive={false}>
              {data.map((row) => (
                <Cell key={row.bucket} fill={getBucketColor(row.bucket)} />
              ))}
            </Bar>
            <Bar
              dataKey="attempted"
              stackId="d"
              fill={ATTEMPTED_COLOR}
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
