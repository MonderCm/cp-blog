import { useMemo, useState } from "react";

import type { PlatformId } from "@/domain";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { PageHeader } from "@/components/ui/PageHeader";
import { PLATFORM_UI } from "@/components/ui/PlatformBadge";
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
  formatRelativeStart,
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
  const [filter, setFilter] = useState<PlatformId | null>(null);
  const [retrying, setRetrying] = useState<Set<PlatformId>>(new Set());

  // 每次挂载取一次基准时间;倒计时/今天标记随数据刷新导致的重挂载更新即可。
  const [now] = useState(() => Date.now());
  const todayKey = new Date(now).toISOString().slice(0, 10);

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

  const visibleContests = useMemo(
    () =>
      contests.filter(
        (contest) => filter === null || contest.platform === filter,
      ),
    [contests, filter],
  );
  const groups = useMemo(
    () => groupContestsByDate(visibleContests),
    [visibleContests],
  );

  if (isLoading) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在获取比赛"
        description="正在从 Codeforces、AtCoder 和牛客拉取近期比赛。"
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
            : "检查一下网络再点重试，上次拿到的比赛仍然能看。"
        }
        actionLabel="重试"
        onAction={() => refetch()}
      />
    );
  }

  return (
    <main aria-labelledby="contests-title" className="mx-auto w-full max-w-4xl">
      <PageHeader
        eyebrow="Contests"
        title="近期比赛"
        titleId="contests-title"
        meta={
          <>
            {formatSyncedAt(syncedAt)}
            {isFetching ? " · 同步中…" : ""}
          </>
        }
        actions={
          <Button
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "同步中…" : "刷新"}
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        <Chip
          label="全部"
          active={filter === null}
          onClick={() => setFilter(null)}
        />
        {platforms.map((result) => (
          <Chip
            key={result.platform}
            label={PLATFORM_LABELS[result.platform]}
            active={filter === result.platform}
            failed={result.status === "failed"}
            activeClass={PLATFORM_UI[result.platform].chipActive}
            onClick={() =>
              setFilter((current) =>
                current === result.platform ? null : result.platform,
              )
            }
          />
        ))}
      </div>

      {fromCache ? (
        <Card className="mt-4 bg-surface-muted px-4 py-3">
          <p className="text-xs text-secondary">
            刚才同步失败了，先显示上次的结果
            {cachedSyncedAt ? `（${formatSyncedAt(cachedSyncedAt)}）` : ""}
            ；点「刷新」再试。
          </p>
        </Card>
      ) : hasFailure ? (
        <Card className="mt-4 flex flex-wrap items-center gap-3 bg-surface-muted px-4 py-3">
          <p className="text-xs text-secondary">
            有平台没同步上，先看已拿到的赛程。
          </p>
          {failedPlatforms.map((result) => (
            <Button
              key={result.platform}
              size="sm"
              variant="secondary"
              disabled={retrying.has(result.platform)}
              onClick={() => retryPlatform(result.platform)}
            >
              {retrying.has(result.platform)
                ? `${PLATFORM_LABELS[result.platform]} 重试中…`
                : `重试 ${PLATFORM_LABELS[result.platform]}`}
            </Button>
          ))}
        </Card>
      ) : null}

      {groups.length === 0 ? (
        <StatePanel
          className="mt-6"
          eyebrow="空"
          title="近期没有比赛"
          description="这段时间没有比赛。点右上角 ⚙ 可以扩大同步范围。"
          actionLabel="刷新"
          onAction={() => refetch()}
        />
      ) : (
        <div className="mt-6 space-y-8">
          {groups.map((group) => (
            <section
              key={group.date}
              aria-label={formatContestDate(group.date)}
            >
              <div className="sticky top-0 z-10 -mx-1 mb-3 flex items-center gap-2 rounded-md bg-background/75 px-2 py-2 backdrop-blur-md">
                {group.date === todayKey ? (
                  <span className="size-1.5 rounded-full bg-accent" />
                ) : null}
                <p className="text-sm font-semibold text-primary">
                  {group.date === todayKey ? "今天 " : ""}
                  {formatContestDate(group.date)}
                  <span className="ml-2 font-normal text-tertiary">
                    {formatContestWeekday(group.date)}
                  </span>
                </p>
                <span className="ml-auto rounded-full bg-surface-muted px-2 py-0.5 text-xs tabular-nums text-tertiary">
                  {group.contests.length} 场
                </span>
              </div>
              <ul className="space-y-2">
                {group.contests.map((contest) => {
                  const favorited = isFavorite(contest);
                  const countdown = formatRelativeStart(
                    contest.startsAt,
                    contest.durationSeconds,
                    now,
                  );
                  return (
                    <Card
                      as="li"
                      interactive
                      key={`${contest.platform}:${contest.id}`}
                      className="relative flex items-center gap-4 overflow-hidden py-2.5 pr-2.5 pl-4"
                    >
                      <span
                        className={
                          "absolute inset-y-0 left-0 w-[3px] " +
                          PLATFORM_UI[contest.platform].bar
                        }
                      />
                      <div className="min-w-14 shrink-0 whitespace-nowrap">
                        <p className="text-sm font-semibold tabular-nums text-primary">
                          {formatContestTime(contest.startsAt)}
                        </p>
                        <p className="text-xs leading-snug text-tertiary">
                          {formatContestDuration(contest.durationSeconds)}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="min-w-0 truncate text-sm font-medium text-primary">
                            {contest.name}
                          </p>
                          {countdown ? (
                            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-text">
                              {countdown}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-pressed={favorited}
                        aria-label={
                          favorited
                            ? `取消收藏 ${contest.name}`
                            : `收藏 ${contest.name}`
                        }
                        onClick={() => toggleFavorite(contest)}
                        className={`grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-150 active:scale-90 ${
                          favorited
                            ? "text-warning"
                            : "text-tertiary hover:text-secondary"
                        }`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="size-4"
                          fill={favorited ? "currentColor" : "none"}
                          stroke={favorited ? undefined : "currentColor"}
                          strokeWidth={favorited ? undefined : 1.6}
                        >
                          <path d="m12 3 2.7 5.47 6.03.88-4.36 4.25 1.03 6-5.4-2.84L6.6 19.6l1.03-6L3.27 9.35l6.03-.88L12 3Z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        aria-label={`打开 ${contest.name}`}
                        onClick={() => openContest(contest)}
                        className="group grid size-8 shrink-0 place-items-center rounded-full text-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-primary active:scale-90"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="size-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        >
                          <path d="M7 17 17 7M9 7h8v8" />
                        </svg>
                      </button>
                    </Card>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
