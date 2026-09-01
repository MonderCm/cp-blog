import type { PlatformId } from "@/domain";
import { PLATFORM_UI } from "@/components/ui/PlatformBadge";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { Marquee } from "@/components/motion/Marquee";
import { Skeleton } from "@/components/motion/Skeleton";
import { useRatings } from "@/features/ratings/useRatings";
import { useSubmissions } from "@/features/submissions/useSubmissions";
import { navigationHash } from "@/app/navigation";

const PLATFORM_ORDER: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];

const APPS: { name: string; dot: string }[] = [
  { name: "Steam", dot: "bg-steam" },
  { name: "小黑盒", dot: "bg-xhh" },
  { name: "bilibili", dot: "bg-bili" },
];

function statusText(status: string): string {
  if (status === "not_configured") return "未配置 Handle";
  if (status === "unsupported") return "暂不支持查询";
  if (status === "failed") return "同步失败";
  return "—";
}

export function HubPage() {
  const { ratings, platforms, isLoading } = useRatings();
  const { submissions } = useSubmissions();

  return (
    <main aria-labelledby="hub-title" className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow="Hub"
        titleId="hub-title"
        title="总览"
        description="个人站门面：OJ 数据与各应用状态，一目了然。"
      />

      {isLoading ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-[300px_1fr]">
          <Skeleton className="h-48 rounded-xl border border-border" />
          <Skeleton className="h-48 rounded-xl border border-border" />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-[300px_1fr]">
            <Card
              as="section"
              aria-label="个人名片"
              className="flex flex-col px-5 py-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,var(--accent),var(--accent-text))] text-sm font-semibold text-accent-contrast">
                  OJ
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-primary">
                    OJ Helper
                  </p>
                  <p className="mt-0.5 text-xs text-tertiary">
                    浏览器模式 · 数据存本机
                  </p>
                </div>
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-6">
                <div>
                  <p className="text-xl font-semibold tabular-nums text-primary">
                    {ratings.length}
                  </p>
                  <p className="mt-0.5 text-xs text-tertiary">已同步 Rating</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tabular-nums text-primary">
                    {submissions.length}
                  </p>
                  <p className="mt-0.5 text-xs text-tertiary">本地提交记录</p>
                </div>
              </div>
            </Card>

            <Card
              as="section"
              aria-label="OJ 数据摘要"
              className="flex flex-col px-5 py-5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-primary">OJ 数据</h2>
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = navigationHash("dashboard");
                  }}
                  className="text-xs text-accent-text transition-colors duration-150 hover:text-accent-hover"
                >
                  查看详情 →
                </button>
              </div>
              <ul className="mt-4 divide-y divide-border">
                {PLATFORM_ORDER.map((platform) => {
                  const ui = PLATFORM_UI[platform];
                  const entry = platforms.find((p) => p.platform === platform);
                  const rating =
                    entry && entry.status === "success" && entry.rating
                      ? entry.rating.current
                      : null;
                  return (
                    <li
                      key={platform}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <span className="flex items-center gap-2 text-sm text-secondary">
                        <span className={`size-2 rounded-full ${ui.dot}`} />
                        {ui.label}
                      </span>
                      {rating !== null ? (
                        <span className="text-sm font-medium tabular-nums text-primary">
                          {rating}
                        </span>
                      ) : (
                        <span className="text-xs text-tertiary">
                          {entry ? statusText(entry.status) : "未同步"}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          <section aria-label="应用摘要" className="mt-4">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.14em] text-tertiary">
              应用
            </h2>
            <div className="mt-2 grid gap-4 sm:grid-cols-3">
              {APPS.map((app) => (
                <Card
                  key={app.name}
                  interactive
                  className="cursor-pointer px-5 py-5"
                  onClick={() => {
                    window.location.hash = navigationHash("apps");
                  }}
                >
                  <span className="flex items-center gap-2">
                    <span className={`size-2 rounded-full ${app.dot}`} />
                    <span className="text-sm font-medium text-primary">
                      {app.name}
                    </span>
                  </span>
                  <p className="mt-3 text-xs text-tertiary">待接入</p>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="mt-10">
        <Marquee
          items={[
            "OJ HELPER",
            "STEAM",
            "小黑盒",
            "BILIBILI",
            "LOCAL FIRST",
            "KEEP BUILDING",
          ]}
        />
      </div>
    </main>
  );
}
