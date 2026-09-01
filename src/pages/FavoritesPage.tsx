import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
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
        title="正在读取收藏"
        description="收藏只存在本机，不会上传。"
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
      <PageHeader
        eyebrow="Favorites"
        title="OJ 收藏"
        titleId="favorites-title"
        description="收藏的比赛统一放在这里，只存在本机。"
        meta={`共 ${favorites.length} 场 · 只存在本机`}
      />

      {favorites.length === 0 ? (
        <StatePanel
          className="mt-6"
          eyebrow="空"
          title="还没有收藏"
          description="在「比赛」页点星标收藏比赛，之后在这里统一查看。"
        />
      ) : (
        <ul className="mt-6 space-y-2">
          {favorites.map((favorite) => (
            <Card
              as="li"
              interactive
              key={`${favorite.platform}:${favorite.id}`}
              className="flex items-center gap-4 px-3.5 py-2.5"
            >
              <span className="shrink-0 rounded-sm border border-border bg-surface-muted px-2 py-1 text-xs text-secondary">
                {PLATFORM_LABELS[favorite.platform]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-primary">
                  {favorite.name}
                </p>
                <p className="mt-1 text-xs text-tertiary">
                  {formatContestDateTime(favorite.startsAt)} ·{" "}
                  {formatContestDuration(favorite.durationSeconds)}
                </p>
                {favorite.note ? (
                  <p className="mt-1 truncate text-xs text-secondary">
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
                className="shrink-0 text-secondary"
                aria-label={`取消收藏 ${favorite.name}`}
                onClick={() => removeFavorite(favorite.platform, favorite.id)}
              >
                取消收藏
              </Button>
            </Card>
          ))}
        </ul>
      )}
    </main>
  );
}
