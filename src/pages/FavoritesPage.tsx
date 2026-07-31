import { Button } from "@/components/ui/Button";
import { StatePanel } from "@/components/ui/StatePanel";
import { openContest } from "@/features/contests/openContest";
import {
  formatContestDateTime,
  formatContestDuration,
  PLATFORM_LABELS,
} from "@/features/contests/contestView";
import { useFavorites } from "@/features/favorites/useFavorites";

export function FavoritesPage() {
  const { favorites, removeFavorite, isLoading, isError, error, refetch } =
    useFavorites();

  if (isLoading) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在读取本地收藏"
        description="收藏数据只保存在本机，不会上传到任何服务器。"
      />
    );
  }

  if (isError) {
    return (
      <StatePanel
        eyebrow="读取失败"
        title="无法读取收藏"
        description={
          error instanceof Error ? error.message : "本地收藏数据读取失败。"
        }
        actionLabel="重试"
        onAction={() => refetch()}
      />
    );
  }

  return (
    <main
      aria-labelledby="favorites-title"
      className="mx-auto w-full max-w-4xl"
    >
      <div>
        <p className="text-sm text-[var(--accent-text)]">收藏</p>
        <h1
          id="favorites-title"
          className="mt-3 text-4xl tracking-tighter text-[var(--text-primary)] sm:text-5xl"
        >
          本地收藏
        </h1>
        <p className="mt-3 text-xs text-[var(--text-tertiary)]">
          共 {favorites.length} 场比赛 · 数据仅保存在本机
        </p>
      </div>

      {favorites.length === 0 ? (
        <StatePanel
          className="mt-8"
          eyebrow="空"
          title="还没有收藏"
          description="在「比赛」页点击星标即可收藏一场比赛，收藏会保存在本机并支持导出。"
        />
      ) : (
        <ul className="mt-8 space-y-2">
          {favorites.map((favorite) => (
            <li
              key={`${favorite.platform}:${favorite.id}`}
              className="flex items-center gap-4 rounded-2xl border border-[var(--border)] px-4 py-3 transition hover:border-[var(--border-strong)]"
            >
              <span className="shrink-0 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]">
                {PLATFORM_LABELS[favorite.platform]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-[var(--text-primary)]">
                  {favorite.name}
                </p>
                <p className="mt-1 text-xs text-[var(--text-tertiary)]">
                  {formatContestDateTime(favorite.startsAt)} ·{" "}
                  {formatContestDuration(favorite.durationSeconds)}
                </p>
                {favorite.note ? (
                  <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                    备注：{favorite.note}
                  </p>
                ) : null}
              </div>
              <Button
                variant="ghost"
                className="shrink-0"
                onClick={() => openContest(favorite)}
              >
                打开
              </Button>
              <Button
                variant="ghost"
                className="shrink-0 text-[var(--text-secondary)]"
                aria-label={`取消收藏 ${favorite.name}`}
                onClick={() => removeFavorite(favorite.platform, favorite.id)}
              >
                取消收藏
              </Button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
