import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const APPS: { name: string; dot: string; description: string }[] = [
  {
    name: "Steam",
    dot: "bg-steam",
    description: "游戏库与游玩状态",
  },
  {
    name: "小黑盒",
    dot: "bg-xhh",
    description: "游戏成绩与社区",
  },
  {
    name: "bilibili",
    dot: "bg-bili",
    description: "投稿与追番动态",
  },
];

export function AppsPage() {
  return (
    <main aria-labelledby="apps-title" className="mx-auto w-full max-w-4xl">
      <PageHeader
        eyebrow="Apps"
        titleId="apps-title"
        title="应用中心"
        description="聚合你在各平台的足迹。接入数据前先占位。"
      />

      <div className="mt-6 space-y-4">
        {APPS.map((app) => (
          <Card key={app.name} className="flex items-center gap-4 px-5 py-5">
            <span className={`size-2 shrink-0 rounded-full ${app.dot}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-primary">{app.name}</p>
              <p className="mt-1 text-xs text-secondary">{app.description}</p>
            </div>
            <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs text-tertiary">
              待接入
            </span>
          </Card>
        ))}
      </div>

      <p className="mt-8 text-xs text-tertiary">
        数据接入需要各平台的 API 支持与代理配置，规划中。
      </p>
    </main>
  );
}
