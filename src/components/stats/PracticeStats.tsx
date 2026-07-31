import { useMemo } from "react";

import type { Submission } from "../../domain";
import {
  buildDailyHeatmap,
  buildDifficultyBuckets,
  buildTagStats,
  buildVerdictBreakdown,
  countAccepted,
} from "../../features/submissions/submissionStats";

const HEATMAP_DAYS = 84;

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

function heatLevel(accepted: number, total: number): string {
  if (total === 0) return "bg-[var(--surface-muted)]";
  if (accepted === 0) return "bg-[var(--accent)] opacity-25";
  if (accepted <= 2) return "bg-[var(--accent)] opacity-55";
  return "bg-[var(--accent)]";
}

/**
 * Practice statistics over the locally merged submission list: solved count,
 * a 12-week activity heatmap, verdict breakdown, top tags and difficulty
 * distribution. Pure presentation — all numbers come from the shared
 * submissionStats helpers.
 */
export function PracticeStats({ submissions }: { submissions: Submission[] }) {
  const solved = useMemo(() => countAccepted(submissions), [submissions]);
  const heatmap = useMemo(
    () => buildDailyHeatmap(submissions, HEATMAP_DAYS),
    [submissions],
  );
  const verdicts = useMemo(
    () => buildVerdictBreakdown(submissions),
    [submissions],
  );
  const tags = useMemo(() => buildTagStats(submissions, 10), [submissions]);
  const buckets = useMemo(
    () => buildDifficultyBuckets(submissions),
    [submissions],
  );

  const totalSubmissions = submissions.length;
  const maxBucket = buckets.reduce((max, b) => Math.max(max, b.count), 0);
  const verdictEntries = Object.entries(verdicts).filter(
    ([, count]) => count > 0,
  );

  return (
    <section aria-label="练习统计" className="mt-10">
      <h2 className="text-xl tracking-tight text-[var(--text-primary)]">
        练习统计
      </h2>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="解决题目" value={String(solved)} />
        <StatCard label="提交总数" value={String(totalSubmissions)} />
        <StatCard label="AC 提交" value={String(verdicts.accepted)} />
        <StatCard
          label="近 12 周活跃天"
          value={String(heatmap.filter((day) => day.total > 0).length)}
        />
      </div>

      <div className="mt-6 rounded-2xl border border-[var(--border)] p-5">
        <p className="text-sm text-[var(--text-secondary)]">
          最近 {HEATMAP_DAYS} 天提交热力图
        </p>
        <div
          role="img"
          aria-label="每日提交热力图"
          className="mt-4 grid grid-flow-col grid-rows-7 gap-1"
        >
          {heatmap.map((day) => (
            <span
              key={day.date}
              title={`${day.date}：${day.total} 次提交，${day.accepted} 次 AC`}
              className={`size-3 rounded-[3px] ${heatLevel(day.accepted, day.total)}`}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] p-5">
          <p className="text-sm text-[var(--text-secondary)]">评测结果分布</p>
          {verdictEntries.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-tertiary)]">
              暂无提交数据。
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {verdictEntries.map(([verdict, count]) => (
                <li key={verdict} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 text-xs text-[var(--text-secondary)]">
                    {VERDICT_LABELS[verdict] ?? verdict}
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <span
                      className="block h-full rounded-full bg-[var(--accent)]"
                      style={{
                        width: `${Math.round((count / totalSubmissions) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-[var(--text-tertiary)]">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border)] p-5">
          <p className="text-sm text-[var(--text-secondary)]">
            难度分布（AC 去重）
          </p>
          {buckets.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-tertiary)]">
              暂无带难度信息的 AC 题目。
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {buckets.map((bucket) => (
                <li key={bucket.from} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">
                    {bucket.from}–{bucket.to - 1}
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <span
                      className="block h-full rounded-full bg-[var(--accent)]"
                      style={{
                        width: `${Math.round((bucket.count / maxBucket) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="w-10 shrink-0 text-right text-xs tabular-nums text-[var(--text-tertiary)]">
                    {bucket.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {tags.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-[var(--border)] p-5">
          <p className="text-sm text-[var(--text-secondary)]">
            常见标签（AC 题目）
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag.tag}
                className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--text-secondary)]"
              >
                {tag.tag}
                <span className="ml-1.5 tabular-nums text-[var(--text-tertiary)]">
                  {tag.count}
                </span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] px-5 py-4">
      <p className="text-xs text-[var(--text-tertiary)]">{label}</p>
      <p className="mt-1 text-2xl tabular-nums tracking-tight text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}
