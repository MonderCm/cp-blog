import { lazy, Suspense, useState } from "react";

import type { PlatformId } from "../domain";
import { useSettings } from "../features/settings/useSettings";
import { useRatings } from "../features/ratings/useRatings";
import { useSubmissions } from "../features/submissions/useSubmissions";
import { Button } from "../components/ui/Button";
import { StatePanel } from "../components/ui/StatePanel";
import { PracticeStats } from "../components/stats/PracticeStats";
import { RecentSubmissions } from "../components/stats/RecentSubmissions";

/**
 * recharts is heavy; loading the chart lazily keeps it (and recharts) out of
 * the main bundle so the other pages stay light.
 */
const RatingHistoryChart = lazy(() =>
  import("../components/charts/RatingHistoryChart").then((module) => ({
    default: module.RatingHistoryChart,
  })),
);

const PLATFORM_LABELS: Record<PlatformId, string> = {
  codeforces: "Codeforces",
  atcoder: "AtCoder",
  nowcoder: "牛客",
};

const PLATFORM_ORDER: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];

function formatRating(value: number | null): string {
  return value === null ? "—" : String(value);
}

function formatRank(value: string | null): string {
  return value === null || value === "" ? "—" : value;
}

export function DashboardPage() {
  const { settings } = useSettings();
  const {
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
      <main className="mx-auto w-full max-w-3xl">
        <Header />
        <div className="mt-10 space-y-4">
          {PLATFORM_ORDER.map((platform) => (
            <div
              key={platform}
              className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]"
            />
          ))}
        </div>
      </main>
    );
  }

  if (platforms.length === 0) {
    return (
      <main className="mx-auto w-full max-w-3xl">
        <Header />
        <div className="mt-10">
          <StatePanel
            eyebrow="还没有可展示的数据"
            title="先在设置里配置平台 Handle"
            description="在「应用设置」中为已启用的平台填写 Handle，这里就会展示对应的 Rating 概览。所有数据只保存在本机。"
            actionLabel="前往设置"
            onAction={() => {
              window.location.hash = "#/settings";
            }}
          />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl">
      <Header />

      {hasFailure ? (
        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4">
          <p className="text-sm text-[var(--text-secondary)]">
            部分平台同步失败，可单独重试。
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            全部重新同步
          </Button>
        </div>
      ) : null}

      <section className="mt-6 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
        {platforms.map((entry) => {
          const label = PLATFORM_LABELS[entry.platform];

          if (entry.status === "success" && entry.rating) {
            return (
              <article key={entry.platform} className="px-5 py-5">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm text-[var(--text-primary)]">{label}</p>
                  <p className="truncate text-xs text-[var(--text-tertiary)]">
                    {entry.rating.identity.handle}
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Stat
                    label="当前 Rating"
                    value={formatRating(entry.rating.current)}
                  />
                  <Stat
                    label="最高 Rating"
                    value={formatRating(entry.rating.maximum)}
                  />
                  <Stat
                    label="当前段位"
                    value={formatRank(entry.rating.rankLabel)}
                  />
                  <Stat
                    label="最高段位"
                    value={formatRank(entry.rating.maxRankLabel)}
                  />
                </div>
                <Suspense
                  fallback={
                    <div className="mt-4 h-40 w-full animate-pulse rounded-xl bg-[var(--surface-muted)]" />
                  }
                >
                  <RatingHistoryChart history={entry.rating.history} />
                </Suspense>
              </article>
            );
          }

          if (entry.status === "failed") {
            return (
              <article
                key={entry.platform}
                className="flex items-start justify-between gap-4 px-5 py-5"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[var(--text-primary)]">{label}</p>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    {entry.error?.message ?? "同步失败，请稍后重试。"}
                  </p>
                  {entry.error?.retryable ? (
                    <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                      该错误可重试。
                    </p>
                  ) : null}
                </div>
                <Button
                  variant="secondary"
                  disabled={retrying.has(entry.platform)}
                  onClick={() => retryPlatform(entry.platform)}
                >
                  {retrying.has(entry.platform) ? "重试中…" : "重试"}
                </Button>
              </article>
            );
          }

          const message =
            entry.status === "unsupported"
              ? "该平台暂不支持 Rating 查询。"
              : "该平台尚未配置 Handle。";
          return (
            <article key={entry.platform} className="px-5 py-5">
              <p className="text-sm text-[var(--text-primary)]">{label}</p>
              <p className="mt-2 text-sm text-[var(--text-tertiary)]">
                {message}
              </p>
            </article>
          );
        })}
      </section>

      {syncedAt ? (
        <p className="mt-6 text-xs text-[var(--text-tertiary)]">
          最后同步：{new Date(syncedAt).toLocaleString()}
        </p>
      ) : null}

      {submissionsResult.hasFailure ? (
        <div className="mt-10 flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4">
          <p className="text-sm text-[var(--text-secondary)]">
            部分平台的提交同步失败，统计基于本地已缓存的提交。
          </p>
          <Button
            variant="secondary"
            disabled={submissionsResult.isFetching}
            onClick={() => submissionsResult.refetch()}
          >
            {submissionsResult.isFetching ? "同步中…" : "重新同步提交"}
          </Button>
        </div>
      ) : null}

      {submissionsResult.submissions.length > 0 ? (
        <>
          <PracticeStats submissions={submissionsResult.submissions} />
          <RecentSubmissions submissions={submissionsResult.submissions} />
        </>
      ) : submissionsResult.hasAnySuccess ? (
        <section aria-label="练习统计" className="mt-10">
          <h2 className="text-xl tracking-tight text-[var(--text-primary)]">
            练习统计
          </h2>
          <p className="mt-3 text-sm text-[var(--text-tertiary)]">
            暂无提交记录，先去平台上提交一发吧。
          </p>
        </section>
      ) : null}
    </main>
  );
}

function Header() {
  return (
    <>
      <p className="text-sm text-[var(--accent-text)]">数据工作台</p>
      <h1 className="mt-4 text-4xl tracking-tighter text-[var(--text-primary)] sm:text-5xl">
        Profile / Rating 概览
      </h1>
      <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-[var(--text-secondary)]">
        汇总各平台的当前 Rating、最高 Rating
        与段位。单个平台失败只会影响其自身卡片，不阻断其他平台。
      </p>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-[var(--text-tertiary)]">{label}</p>
      <p className="mt-1 text-2xl tabular-nums tracking-tight text-[var(--text-primary)]">
        {value}
      </p>
    </div>
  );
}
