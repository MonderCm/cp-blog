import { useMemo } from "react";

import { useUiStore } from "@/app/store/uiStore";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatePanel } from "@/components/ui/StatePanel";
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

  const problemMap = useMemo(
    () => buildDailyProblemMap(submissions),
    [submissions],
  );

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
          <div className="h-56 animate-pulse rounded-xl border border-border bg-surface-muted" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-xl border border-border bg-surface-muted"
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
        <Card className="mt-5 flex items-center justify-between gap-4 bg-surface-muted px-4 py-3">
          <p className="text-sm text-secondary">
            部分平台的提交同步失败，统计基于本地已缓存的提交。
          </p>
          <Button variant="secondary" disabled={isFetching} onClick={refetch}>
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
          <Card className="mt-5 p-4">
            <p className="text-sm text-secondary">刷题日历</p>
            <div className="mt-3">
              <Heatmap submissions={problemMap} />
            </div>
          </Card>

          <PracticeStats submissions={submissions} />
          <ProblemLog submissions={submissions} />
        </>
      )}
    </main>
  );
}

function Header() {
  return (
    <PageHeader
      eyebrow="Practice"
      title="练习"
      description="每天刷了什么题，一眼看清。"
    />
  );
}
