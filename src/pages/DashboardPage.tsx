import { lazy, Suspense, useState } from "react";

import type { PlatformId } from "../domain";
import { useSettings } from "../features/settings/useSettings";
import { useRatings } from "../features/ratings/useRatings";
import { useSubmissions } from "../features/submissions/useSubmissions";
import { hasDrawableHistory } from "../features/ratings/ratingChart";
import { getRankColor } from "../lib/rank-color";
import { useUiStore } from "../app/store/uiStore";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { PageHeader } from "../components/ui/PageHeader";
import { PLATFORM_UI } from "../components/ui/PlatformBadge";
import { StatePanel } from "../components/ui/StatePanel";
import { PracticeCharts } from "../components/stats/PracticeStats";

/**
 * recharts is heavy; loading the chart lazily keeps it (and recharts) out of
 * the main bundle so the other pages stay light.
 */
const CombinedRatingChart = lazy(() =>
  import("../components/charts/CombinedRatingChart").then((module) => ({
    default: module.CombinedRatingChart,
  })),
);

const PLATFORM_ORDER: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];

function formatRating(value: number | null): string {
  return value === null ? "—" : String(value);
}

export function DashboardPage() {
  const { settings } = useSettings();
  const openSettings = useUiStore((state) => state.openSettings);
  const {
    ratings,
    platforms,
    syncedAt,
    hasFailure,
    isLoading,
    refetch,
    refetchPlatform,
  } = useRatings();
  const submissionsResult = useSubmissions();
  const [retrying, setRetrying] = useState<Set<PlatformId>>(new Set());

  const retryPlatform = (platform: PlatformId) => {
    setRetrying((prev) => new Set(prev).add(platform));
    void refetchPlatform(platform).finally(() => {
      setRetrying((prev) => {
        const next = new Set(prev);
        next.delete(platform);
        return next;
      });
    });
  };

  if (!settings) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在读取本地设置"
        description="设置保存在本机，不会影响其他设备。"
      />
    );
  }

  if (isLoading && syncedAt === null) {
    return (
      <main className="mx-auto w-full max-w-4xl">
        <Header />
        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {PLATFORM_ORDER.map((platform) => (
            <div
              key={platform}
              className="h-32 animate-pulse rounded-xl border border-border bg-surface-muted"
            />
          ))}
        </div>
        <div className="mt-3 h-80 animate-pulse rounded-xl border border-border bg-surface-muted" />
      </main>
    );
  }

  if (platforms.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl">
        <Header />
        <div className="mt-10">
          <StatePanel
            eyebrow="还没有可展示的数据"
            title="先配置平台 Handle"
            description="在设置里为平台填写 Handle，这里就会展示对应的 Rating 概览。所有数据只保存在本机。"
            actionLabel="打开设置"
            onAction={openSettings}
          />
        </div>
      </main>
    );
  }

  const showChart = ratings.some(hasDrawableHistory);

  return (
    <main className="mx-auto w-full max-w-4xl">
      <Header />

      {hasFailure ? (
        <Card className="mt-6 flex items-center justify-between gap-4 bg-surface-muted px-4 py-3">
          <p className="text-sm text-secondary">
            部分平台同步失败，可单独重试。
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            全部重新同步
          </Button>
        </Card>
      ) : null}

      <section
        aria-label="平台 Rating 概览"
        className="mt-6 grid gap-3 sm:grid-cols-3"
      >
        {platforms.map((entry) => {
          const ui = PLATFORM_UI[entry.platform];

          if (entry.status === "success" && entry.rating) {
            const rankColor = getRankColor(
              entry.platform,
              entry.rating.current,
            );
            return (
              <Card
                as="article"
                key={entry.platform}
                className="relative overflow-hidden px-4 py-3"
              >
                <span
                  className={`absolute inset-x-0 top-0 h-[3px] ${ui.bar}`}
                />
                <div className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${ui.dot}`} />
                  <p className="text-sm font-medium text-primary">{ui.label}</p>
                  <p className="min-w-0 truncate font-mono text-xs text-tertiary">
                    @{entry.rating.identity.handle}
                  </p>
                </div>
                <p
                  className={`mt-3 text-2xl font-semibold tabular-nums tracking-tight ${ui.text}`}
                >
                  {formatRating(entry.rating.current)}
                </p>
                <p
                  className={
                    rankColor
                      ? "mt-1 text-xs font-medium"
                      : "mt-1 text-xs text-secondary"
                  }
                  style={rankColor ? { color: rankColor } : undefined}
                >
                  {entry.rating.rankLabel || "—"}
                </p>
                <p className="mt-2 text-xs text-tertiary">
                  最高 {formatRating(entry.rating.maximum)}
                  {entry.rating.maxRankLabel
                    ? ` · ${entry.rating.maxRankLabel}`
                    : ""}
                </p>
              </Card>
            );
          }

          if (entry.status === "failed") {
            return (
              <Card
                as="article"
                key={entry.platform}
                className="relative overflow-hidden px-4 py-3"
              >
                <span
                  className={`absolute inset-x-0 top-0 h-[3px] ${ui.bar}`}
                />
                <p className="text-sm font-medium text-primary">{ui.label}</p>
                <p className="mt-2 text-sm text-secondary">
                  {entry.error?.message ?? "同步失败，请稍后重试。"}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-3"
                  disabled={retrying.has(entry.platform)}
                  onClick={() => retryPlatform(entry.platform)}
                >
                  {retrying.has(entry.platform) ? "重试中…" : "重试"}
                </Button>
              </Card>
            );
          }

          const message =
            entry.status === "unsupported"
              ? "该平台暂不支持 Rating 查询。"
              : "该平台尚未配置 Handle。";
          return (
            <Card
              as="article"
              key={entry.platform}
              className="relative overflow-hidden px-4 py-3"
            >
              <span className={`absolute inset-x-0 top-0 h-[3px] ${ui.bar}`} />
              <p className="text-sm font-medium text-primary">{ui.label}</p>
              <p className="mt-2 text-sm text-tertiary">{message}</p>
            </Card>
          );
        })}
      </section>

      {showChart ? (
        <Card className="mt-3 px-4 py-3">
          <p className="text-sm text-secondary">Rating 变化曲线</p>
          <div className="mt-3">
            <Suspense
              fallback={
                <div className="h-72 w-full animate-pulse rounded-lg bg-surface-muted sm:h-80" />
              }
            >
              <CombinedRatingChart summaries={ratings} />
            </Suspense>
          </div>
        </Card>
      ) : null}

      {syncedAt ? (
        <p className="mt-6 text-xs text-tertiary">
          最后同步：{new Date(syncedAt).toLocaleString()}
        </p>
      ) : null}

      {submissionsResult.submissions.length > 0 ? (
        <PracticeCharts submissions={submissionsResult.submissions} />
      ) : null}
    </main>
  );
}

function Header() {
  return (
    <PageHeader
      eyebrow="Data"
      title="数据总览"
      description="三个平台的 Rating 走势与做题画像。"
    />
  );
}
