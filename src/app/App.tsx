import { useMemo } from "react";

import { useHashNavigation } from "@/app/useHashNavigation";
import { useTheme } from "@/app/useTheme";
import { AppShell } from "@/components/layout/AppShell";
import { ContestsPage } from "@/pages/ContestsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { FavoritesPage } from "@/pages/FavoritesPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { useReminderScheduler } from "@/features/reminders/useReminderScheduler";

const pageDefinitions = {
  contests: {
    title: "近期比赛",
    description:
      "按日期聚合 Codeforces、AtCoder 与牛客赛程，保留上次成功同步结果，并让每个平台独立失败。",
    items: [
      "日期分组与平台筛选",
      "本地收藏与最后同步时间",
      "系统浏览器安全打开比赛",
    ],
  },
  dashboard: {
    title: "训练数据",
    description:
      "把 Rating、提交、热力图和统计收拢到一个数据工作台，不再拆成互相重复的大页面。",
    items: [
      "当前与最高 Rating",
      "历史曲线与提交热力图",
      "标签、难度和最近提交",
    ],
  },
  favorites: {
    title: "本地收藏",
    description:
      "收藏比赛与训练任务，所有数据只保存在本机，并支持后续导入和导出。",
    items: ["收藏比赛", "训练状态与备注", "本地持久化和数据导出"],
  },
  settings: {
    title: "应用设置",
    description:
      "集中管理三个平台的 Handle、启用状态、同步范围和桌面应用偏好。",
    items: ["平台账号与能力提示", "同步范围和缓存策略", "主题、通知和应用信息"],
  },
} as const;

export function App() {
  const { activeId, navigate } = useHashNavigation();
  const { theme, toggleTheme } = useTheme();
  useReminderScheduler();
  const page = useMemo(() => pageDefinitions[activeId], [activeId]);

  return (
    <AppShell
      activeId={activeId}
      theme={theme}
      onNavigate={navigate}
      onToggleTheme={toggleTheme}
    >
      {activeId === "contests" ? (
        <ContestsPage />
      ) : activeId === "dashboard" ? (
        <DashboardPage />
      ) : activeId === "favorites" ? (
        <FavoritesPage />
      ) : activeId === "settings" ? (
        <SettingsPage />
      ) : (
        <PlaceholderPage id={activeId} {...page} />
      )}
    </AppShell>
  );
}
