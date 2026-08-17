import { useEffect, useMemo, useRef, useState } from "react";

import type { PlatformId, Submission, SubmissionVerdict } from "@/domain";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { PLATFORM_UI } from "@/components/ui/PlatformBadge";
import { openExternal } from "@/features/contests/openContest";
import { getCfBandColor } from "@/features/ratings/combinedRatingChart";
import { buildProblemLog } from "@/features/submissions/submissionStats";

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

const PLATFORM_SHORT: Record<PlatformId, string> = {
  codeforces: "CF",
  atcoder: "AtC",
  nowcoder: "NC",
};

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const DAYS_PER_PAGE = 14;

function verdictBadgeClass(verdict: SubmissionVerdict): string {
  if (verdict === "accepted") return "bg-success-soft text-success";
  if (verdict === "pending") return "bg-warning-soft text-warning";
  return "bg-danger-soft text-danger";
}

/** "YYYY-MM-DD"（上海时区日期）→ "M月D日 周几"。 */
function formatDayLabel(date: string): string {
  const [, month, day] = date.split("-");
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00+08:00`).getDay()];
  return `${Number(month)}月${Number(day)}日 ${weekday}`;
}

/**
 * 按天分组、按题去重（AC 优先）的做题日志,支持平台筛选与无限滚动加载。
 */
export function ProblemLog({ submissions }: { submissions: Submission[] }) {
  const [filter, setFilter] = useState<PlatformId | null>(null);
  const [visibleDays, setVisibleDays] = useState(DAYS_PER_PAGE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const days = useMemo(() => buildProblemLog(submissions), [submissions]);

  const availablePlatforms = useMemo(() => {
    const seen = new Set<PlatformId>();
    for (const day of days) {
      for (const problem of day.problems) seen.add(problem.platform);
    }
    return (Object.keys(PLATFORM_UI) as PlatformId[]).filter((id) =>
      seen.has(id),
    );
  }, [days]);

  const filteredDays = useMemo(() => {
    if (filter === null) return days;
    return days
      .map((day) => ({
        ...day,
        problems: day.problems.filter((problem) => problem.platform === filter),
      }))
      .filter((day) => day.problems.length > 0);
  }, [days, filter]);

  const hasMore = filteredDays.length > visibleDays;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleDays((current) => current + DAYS_PER_PAGE);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, visibleDays, filter]);

  if (submissions.length === 0) return null;

  const visible = filteredDays.slice(0, visibleDays);

  return (
    <section aria-label="做过的题" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight text-primary">
          做过的题
        </h2>
        <div className="flex flex-wrap gap-2">
          <Chip
            label="全部"
            active={filter === null}
            onClick={() => setFilter(null)}
          />
          {availablePlatforms.map((platform) => (
            <Chip
              key={platform}
              label={PLATFORM_UI[platform].label}
              active={filter === platform}
              activeClass={PLATFORM_UI[platform].chipActive}
              onClick={() =>
                setFilter((current) => (current === platform ? null : platform))
              }
            />
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-4">
        {visible.map((day) => (
          <Card key={day.date} className="overflow-hidden">
            <div className="flex items-center px-3.5 py-2.5">
              <p className="text-sm font-medium text-primary">
                {formatDayLabel(day.date)}
              </p>
              <span className="ml-auto rounded-full bg-surface-muted px-2 py-0.5 text-xs tabular-nums text-tertiary">
                {day.problems.length} 题
              </span>
            </div>
            <ul className="divide-y divide-border border-t border-border">
              {day.problems.map((problem) => (
                <li
                  key={problem.key}
                  className="flex items-center gap-3 px-3.5 py-2"
                >
                  <span
                    className={`shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-semibold ${PLATFORM_UI[problem.platform].badge}`}
                  >
                    {PLATFORM_SHORT[problem.platform]}
                  </span>
                  {problem.url ? (
                    <button
                      type="button"
                      onClick={() => openExternal(problem.url!)}
                      className="min-w-0 flex-1 truncate text-left text-sm text-primary hover:underline"
                    >
                      {problem.name}
                    </button>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-sm text-primary">
                      {problem.name}
                    </span>
                  )}
                  {problem.difficulty != null ? (
                    <span
                      className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-mono font-medium tabular-nums"
                      style={{ color: getCfBandColor(problem.difficulty) }}
                    >
                      {problem.difficulty}
                    </span>
                  ) : problem.score != null && problem.score > 0 ? (
                    <span className="shrink-0 rounded-sm px-1.5 py-0.5 text-[11px] font-mono font-medium tabular-nums text-tertiary">
                      {problem.score}
                    </span>
                  ) : null}
                  <span
                    className={`shrink-0 rounded-sm px-2 py-0.5 text-xs font-medium ${verdictBadgeClass(problem.verdict)}`}
                  >
                    {VERDICT_LABELS[problem.verdict] ?? problem.verdict}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <div ref={sentinelRef} className="h-1" />
      {hasMore ? (
        <p className="text-xs text-tertiary text-center py-3">
          继续下滑加载更多…
        </p>
      ) : null}
    </section>
  );
}
