import { useMemo, useState } from "react";

import { useUiStore } from "@/app/store/uiStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatePanel } from "@/components/ui/StatePanel";
import { SearchKbd } from "@/components/form/SearchKbd";
import { Slider } from "@/components/form/Slider";
import { Skeleton } from "@/components/motion/Skeleton";
import { StaggerText } from "@/components/motion/StaggerText";
import { Heatmap } from "@/components/stats/Heatmap";
import { PracticeStats } from "@/components/stats/PracticeStats";
import { ProblemLog } from "@/components/stats/ProblemLog";
import { useSettings } from "@/features/settings/useSettings";
import { useSubmissions } from "@/features/submissions/useSubmissions";
import { buildDailyProblemMap } from "@/features/submissions/submissionStats";

export function PracticePage() {
  const { settings } = useSettings();
  const openSettings = useUiStore((state) => state.openSettings);
  const {
    submissions,
    hasFailure,
    hasAnySuccess,
    isLoading,
    isFetching,
    refetch,
  } = useSubmissions();

  const [query, setQuery] = useState("");
  const [minDifficulty, setMinDifficulty] = useState(0);

  const problemMap = useMemo(
    () => buildDailyProblemMap(submissions),
    [submissions],
  );

  const filteredSubmissions = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return submissions.filter((submission) => {
      if (minDifficulty > 0) {
        if (
          submission.difficulty === null ||
          submission.difficulty < minDifficulty
        ) {
          return false;
        }
      }
      if (keyword) {
        const name = (
          submission.problemName ?? submission.problemId
        ).toLowerCase();
        if (!name.includes(keyword)) return false;
      }
      return true;
    });
  }, [submissions, query, minDifficulty]);

  const maxDifficulty = useMemo(() => {
    let max = 0;
    for (const submission of submissions) {
      if (submission.difficulty !== null && submission.difficulty > max) {
        max = submission.difficulty;
      }
    }
    return Math.max(500, Math.ceil(max / 100) * 100);
  }, [submissions]);

  if (!settings) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在读取本地设置"
        description="设置保存在本机，不会影响其他设备。"
      />
    );
  }

  if (isLoading && submissions.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl">
        <Header />
        <div className="mt-6 space-y-3">
          <Skeleton className="h-56 rounded-xl border border-border" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton
                key={index}
                className="h-20 rounded-xl border border-border"
              />
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl">
      <Header />

      {hasFailure ? (
        <Card className="mt-5 flex items-center justify-between gap-4 bg-surface-muted px-5 py-5">
          <p className="text-sm text-secondary">
            部分平台的提交同步失败，统计基于本地已缓存的提交。
          </p>
          <Button variant="shimmer" disabled={isFetching} onClick={refetch}>
            {isFetching ? "同步中…" : "重新同步"}
          </Button>
        </Card>
      ) : null}

      {submissions.length === 0 ? (
        <div className="mt-6">
          {hasAnySuccess ? (
            <StatePanel
              eyebrow="空"
              title="暂无提交记录"
              description="还没有提交记录。去平台上做几道题，回来刷新看看。"
              actionLabel={isFetching ? "同步中…" : "重新同步"}
              onAction={refetch}
            />
          ) : (
            <StatePanel
              eyebrow="还没有可展示的数据"
              title="先配置平台 Handle"
              description="在设置里填好平台账号，这里就会出现你的刷题记录。"
              actionLabel="打开设置"
              onAction={openSettings}
            />
          )}
        </div>
      ) : (
        <>
          <Card className="mt-5 p-5">
            <p className="text-sm text-secondary">刷题日历</p>
            <div className="mt-3">
              <Heatmap submissions={problemMap} />
            </div>
          </Card>

          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <SearchKbd
              value={query}
              onChange={setQuery}
              placeholder="搜索题目…"
            />
            <div className="min-w-56">
              <div className="mb-2 flex items-center justify-between text-xs text-tertiary">
                <span>最低难度</span>
                <span className="font-mono tabular-nums">
                  {minDifficulty === 0 ? "不限" : minDifficulty}
                </span>
              </div>
              <Slider
                aria-label="最低难度筛选"
                min={0}
                max={maxDifficulty}
                step={100}
                value={minDifficulty}
                onChange={setMinDifficulty}
              />
            </div>
          </div>

          {filteredSubmissions.length < submissions.length ? (
            <p className="mt-3 text-xs text-tertiary">
              筛选后 {filteredSubmissions.length} / {submissions.length}{" "}
              条提交； 日历始终展示全部记录。
            </p>
          ) : null}

          <PracticeStats submissions={filteredSubmissions} />
          <ProblemLog submissions={filteredSubmissions} />
        </>
      )}
    </main>
  );
}

function Header() {
  return (
    <PageHeader
      eyebrow="Practice"
      title={<StaggerText text="练习" />}
      description="每天刷了什么题，一眼看清。"
    />
  );
}
