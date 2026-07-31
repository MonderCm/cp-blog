import { useMemo, useState } from "react";

import type { PlatformId } from "@/domain";
import { Button } from "@/components/ui/Button";
import { StatePanel } from "@/components/ui/StatePanel";
import { openContest } from "@/features/contests/openContest";
import { groupContestsByDate } from "@/features/contests/contestSync";
import { useContests } from "@/features/contests/useContests";
import { useFavorites } from "@/features/favorites/useFavorites";
import {
  formatContestDate,
  formatContestDuration,
  formatContestTime,
  formatContestWeekday,
  formatSyncedAt,
  PLATFORM_LABELS,
} from "@/features/contests/contestView";

export function ContestsPage() {
  const {
    contests,
    platforms,
    syncedAt,
    hasFailure,
    fromCache,
    cachedSyncedAt,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    refetchPlatform,
  } = useContests();

  const { isFavorite, toggleFavorite } = useFavorites();
  const [hidden, setHidden] = useState<Set<PlatformId>>(new Set());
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

  const failedPlatforms = platforms.filter(
    (result) => result.status === "failed",
  );

  const togglePlatform = (platform: PlatformId) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      return next;
    });
  };

  const visibleContests = useMemo(
    () => contests.filter((contest) => !hidden.has(contest.platform)),
    [contests, hidden],
  );
  const groups = useMemo(
    () => groupContestsByDate(visibleContests),
    [visibleContests],
  );

  if (isLoading) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在聚合赛程"
        description="正在从 Codeforces、AtCoder 与牛客拉取近期比赛，并保留上次成功结果。"
      />
    );
  }

  if (isError) {
    return (
      <StatePanel
        eyebrow="同步失败"
        title="无法加载比赛列表"
        description={
          error instanceof Error
            ? error.message
            : "请检查网络后重试，已缓存的结果仍可在离线时查看。"
        }
        actionLabel="重试"
        onAction={() => refetch()}
      />
    );
  }

  return (
    <main aria-labelledby="contests-title" className="mx-auto w-full max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--accent-text)]">比赛</p>
          <h1
            id="contests-title"
            className="mt-3 text-4xl tracking-tighter text-[var(--text-primary)] sm:text-5xl"
          >
            近期比赛
          </h1>
          <p className="mt-3 text-xs text-[var(--text-tertiary)]">
            {formatSyncedAt(syncedAt)}
            {isFetching ? " · 同步中…" : ""}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          {isFetching ? "同步中…" : "刷新"}
        </Button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <FilterChip
          label="全部"
          active={hidden.size === 0}
          onClick={() => setHidden(new Set())}
        />
        {platforms.map((result) => (
          <FilterChip
            key={result.platform}
            label={PLATFORM_LABELS[result.platform]}
            active={!hidden.has(result.platform)}
            failed={result.status === "failed"}
            onClick={() => togglePlatform(result.platform)}
          />
        ))}
      </div>

      {fromCache ? (
        <p className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          本次同步全部失败，下方展示{" "}
          {cachedSyncedAt ? formatSyncedAt(cachedSyncedAt) : "上次成功"}{" "}
          的缓存结果；点击「刷新」可重试。
        </p>
      ) : hasFailure ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3">
          <p className="text-xs text-[var(--text-secondary)]">
            部分平台同步失败，下方仅显示成功的结果。
          </p>
          {failedPlatforms.map((result) => (
            <Button
              key={result.platform}
              variant="secondary"
              className="px-3 py-1 text-xs"
              disabled={retrying.has(result.platform)}
              onClick={() => retryPlatform(result.platform)}
            >
              {retrying.has(result.platform)
                ? `${PLATFORM_LABELS[result.platform]} 重试中…`
                : `重试 ${PLATFORM_LABELS[result.platform]}`}
            </Button>
          ))}
        </div>
      ) : null}

      {groups.length === 0 ? (
        <StatePanel
          className="mt-8"
          eyebrow="空"
          title="近期没有比赛"
          description="当前窗口内没有可显示的比赛。可尝试在设置中扩大同步范围，或在上方取消隐藏平台。"
          actionLabel="刷新"
          onAction={() => refetch()}
        />
      ) : (
        <div className="mt-8 space-y-10">
          {groups.map((group) => (
            <section
              key={group.date}
              aria-label={formatContestDate(group.date)}
            >
              <div className="sticky top-0 z-10 -mx-1 mb-3 bg-[var(--background)]/80 px-1 py-2 backdrop-blur">
                <p className="text-sm text-[var(--text-primary)]">
                  {formatContestDate(group.date)}
                  <span className="ml-2 text-[var(--text-tertiary)]">
                    {formatContestWeekday(group.date)}
                  </span>
                </p>
              </div>
              <ul className="space-y-2">
                {group.contests.map((contest) => (
                  <li
                    key={`${contest.platform}:${contest.id}`}
                    className="flex items-center gap-4 rounded-2xl border border-[var(--border)] px-4 py-3 transition hover:border-[var(--border-strong)]"
                  >
                    <span className="shrink-0 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]">
                      {PLATFORM_LABELS[contest.platform]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-[var(--text-primary)]">
                        {contest.name}
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                        {formatContestTime(contest.startsAt)} ·{" "}
                        {formatContestDuration(contest.durationSeconds)}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={isFavorite(contest)}
                      aria-label={
                        isFavorite(contest)
                          ? `取消收藏 ${contest.name}`
                          : `收藏 ${contest.name}`
                      }
                      onClick={() => toggleFavorite(contest)}
                      className={`shrink-0 rounded-full px-2 py-1 text-lg leading-none transition active:scale-[0.95] ${
                        isFavorite(contest)
                          ? "text-amber-400"
                          : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                      }`}
                    >
                      {isFavorite(contest) ? "★" : "☆"}
                    </button>
                    <Button
                      variant="ghost"
                      className="shrink-0"
                      onClick={() => openContest(contest)}
                    >
                      打开
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

interface FilterChipProps {
  label: string;
  active: boolean;
  failed?: boolean;
  onClick: () => void;
}

function FilterChip({ label, active, failed, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition active:scale-[0.98] ${
        active
          ? "border-[var(--accent)] text-[var(--text-primary)]"
          : "border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
      }`}
    >
      {label}
      {failed ? (
        <span
          aria-label="同步失败"
          className="size-1.5 rounded-full bg-red-400"
        />
      ) : null}
    </button>
  );
}
