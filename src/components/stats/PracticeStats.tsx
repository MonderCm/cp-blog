import { lazy, Suspense, useMemo } from "react";

import type { Submission } from "../../domain";
import { Card } from "../ui/Card";
import { DonutChart } from "./DonutChart";
import {
  buildDailyHeatmap,
  buildDifficultySolveStats,
  buildProblemVerdictBreakdown,
  buildTagStats,
  countAccepted,
} from "../../features/submissions/submissionStats";

/**
 * recharts is heavy; loading the bar chart lazily keeps it (and recharts) out
 * of the main bundle so the other pages stay light.
 */
const DifficultyBarChart = lazy(() =>
  import("../charts/DifficultyBarChart").then((module) => ({
    default: module.DifficultyBarChart,
  })),
);

const VERDICT_LABELS: Record<string, string> = {
  accepted: "AC",
  wrong_answer: "WA",
  time_limit: "TLE",
  memory_limit: "MLE",
  runtime_error: "RE",
  compile_error: "CE",
  pending: "评测中",
  other: "其他",
};

const VERDICT_COLORS: Record<string, string> = {
  accepted: "#22c55e",
  wrong_answer: "#ef4444",
  time_limit: "#f59e0b",
  memory_limit: "#ec4899",
  runtime_error: "#a855f7",
  compile_error: "#6366f1",
  pending: "#94a3b8",
  other: "#64748b",
};

/* ---------- 算法标签英 -> 中映射 ---------- */
const TAG_ZH: Record<string, string> = {
  implementation: "模拟",
  math: "数学",
  greedy: "贪心",
  dp: "动态规划",
  "dfs and similar": "搜索",
  search: "搜索",
  "data structures": "数据结构",
  "brute force": "暴力枚举",
  "constructive algorithms": "构造",
  graphs: "图论",
  "graph matchings": "图匹配",
  trees: "树",
  strings: "字符串",
  "string suffix structures": "后缀结构",
  sortings: "排序",
  "binary search": "二分",
  "ternary search": "三分",
  "two pointers": "双指针",
  "number theory": "数论",
  combinatorics: "组合数学",
  probabilities: "概率",
  geometry: "计算几何",
  bitmasks: "状压",
  "shortest paths": "最短路",
  dsu: "并查集",
  "divide and conquer": "分治",
  hashing: "哈希",
  games: "博弈",
  matrices: "矩阵",
  flows: "网络流",
  ternary: "三分",
  interactive: "交互",
  "expression parsing": "表达式解析",
  "chinese remainder theorem": "中国剩余定理",
  fft: "FFT",
  schedules: "调度",
  "2-sat": "2-SAT",
  "meet-in-the-middle": "折半",
  "math/number": "数论",
};

const tagToZh = (tag: string) => TAG_ZH[tag.toLowerCase().trim()] || tag;

/* ---------- 给标签分配稳定颜色(基于字符串哈希) ---------- */
const TAG_PALETTE = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#84cc16",
  "#ef4444",
  "#f97316",
  "#14b8a6",
  "#a855f7",
  "#22c55e",
  "#eab308",
  "#0ea5e9",
  "#d946ef",
];
function colorOf(tag: string): string {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) | 0;
  return TAG_PALETTE[Math.abs(h) % TAG_PALETTE.length];
}

/**
 * Practice overview stat cards over the locally merged submission list:
 * solved count, distinct problems, per-problem AC rate and recent active days.
 * Pure presentation — all numbers come from the shared submissionStats helpers.
 */
export function PracticeStats({ submissions }: { submissions: Submission[] }) {
  const solved = useMemo(() => countAccepted(submissions), [submissions]);
  const activeDays = useMemo(
    () => buildDailyHeatmap(submissions, 84).filter((day) => day.total > 0).length,
    [submissions],
  );
  const verdicts = useMemo(
    () => buildProblemVerdictBreakdown(submissions),
    [submissions],
  );

  const totalProblems = Object.values(verdicts).reduce(
    (sum, count) => sum + count,
    0,
  );
  const acRate =
    totalProblems === 0
      ? "—"
      : `${Math.round((verdicts.accepted / totalProblems) * 100)}%`;

  return (
    <section aria-label="概览" className="mt-5">
      <h2 className="text-base font-semibold tracking-tight text-primary">
        概览
      </h2>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="解决题目" value={String(solved)} />
        <StatCard label="涉及题目数" value={String(totalProblems)} />
        <StatCard label="AC 率" value={acRate} />
        <StatCard label="近 12 周活跃" value={String(activeDays)} />
      </div>
    </section>
  );
}

/**
 * The three chart cards (difficulty distribution, per-problem verdict donut,
 * top algorithm tags donut), shown on the dashboard page.
 */
export function PracticeCharts({ submissions }: { submissions: Submission[] }) {
  const verdicts = useMemo(
    () => buildProblemVerdictBreakdown(submissions),
    [submissions],
  );
  const difficulty = useMemo(
    () => buildDifficultySolveStats(submissions),
    [submissions],
  );
  // 汉化标签后按译名合并计数("dfs and similar"/"search" 都译作"搜索")。
  const tagSegments = useMemo(() => {
    const merged = new Map<string, number>();
    for (const { tag, count } of buildTagStats(submissions, 10)) {
      const label = tagToZh(tag);
      merged.set(label, (merged.get(label) ?? 0) + count);
    }
    return [...merged.entries()]
      .map(([label, value]) => ({ label, value, color: colorOf(label) }))
      .sort((a, b) => b.value - a.value);
  }, [submissions]);

  const totalProblems = Object.values(verdicts).reduce(
    (sum, count) => sum + count,
    0,
  );
  const verdictSegments = Object.entries(verdicts)
    .filter(([, count]) => count > 0)
    .map(([verdict, count]) => ({
      label: VERDICT_LABELS[verdict] ?? verdict,
      value: count,
      color: VERDICT_COLORS[verdict] ?? VERDICT_COLORS.other,
    }));
  const tagTotal = tagSegments.reduce((sum, segment) => sum + segment.value, 0);

  return (
    <section aria-label="做题画像" className="mt-5">
      <Card className="p-4">
        <p className="text-sm text-secondary">难度分布</p>
        {difficulty.length === 0 ? (
          <p className="mt-3 text-sm text-tertiary">暂无带难度信息的题目。</p>
        ) : (
          <div className="mt-3">
            <Suspense
              fallback={
                <div className="h-52 animate-pulse rounded-lg bg-surface-muted" />
              }
            >
              <DifficultyBarChart data={difficulty} />
            </Suspense>
          </div>
        )}
      </Card>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-4">
          <p className="text-sm text-secondary">评测情况</p>
          {verdictSegments.length === 0 ? (
            <p className="mt-3 text-sm text-tertiary">暂无提交数据。</p>
          ) : (
            <div className="mt-3">
              <DonutChart
                segments={verdictSegments}
                centerValue={String(totalProblems)}
                centerLabel="题目"
                ariaLabel="按题去重的评测结果分布"
              />
            </div>
          )}
        </Card>

        {tagSegments.length > 0 ? (
          <Card className="p-4">
            <p className="text-sm text-secondary">算法标签</p>
            <div className="mt-3">
              <DonutChart
                segments={tagSegments}
                centerValue={String(tagTotal)}
                centerLabel="题次"
                ariaLabel="AC 题目常见算法标签分布"
              />
            </div>
          </Card>
        ) : null}
      </div>
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-xs text-tertiary">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-primary">
        {value}
      </p>
    </Card>
  );
}
