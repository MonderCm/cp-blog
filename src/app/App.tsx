import { useMemo } from "react";

import { useHashNavigation } from "@/app/useHashNavigation";
import { useTheme } from "@/app/useTheme";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsDrawer } from "@/components/settings/SettingsDrawer";
import { ContestsPage } from "@/pages/ContestsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { FavoritesPage } from "@/pages/FavoritesPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";
import { PracticePage } from "@/pages/PracticePage";
import { useReminderScheduler } from "@/features/reminders/useReminderScheduler";

const pageDefinitions = {
  contests: {
    title: "近期比赛",
    description:
      "按日期查看 Codeforces、AtCoder 和牛客的近期比赛，可收藏、可提醒。",
    items: [
      "日期分组与平台筛选",
      "本地收藏与最后同步时间",
      "系统浏览器安全打开比赛",
    ],
  },
  dashboard: {
    title: "数据",
    description: "三平台 Rating 与做题画像，一眼看清状态。",
    items: ["当前与最高 Rating", "三平台合并历史曲线", "单平台独立重试"],
  },
  practice: {
    title: "练习",
    description: "刷题日历、题目分布和最近提交。",
    items: ["全年刷题热力图", "按题去重的判定分布", "最近提交与外链"],
  },
  favorites: {
    title: "本地收藏",
    description: "收藏的比赛统一放在这里，只存在本机。",
    items: ["收藏比赛", "训练状态与备注", "本地持久化和数据导出"],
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
      <div key={activeId} className="animate-fade-in">
        {activeId === "contests" ? (
          <ContestsPage />
        ) : activeId === "dashboard" ? (
          <DashboardPage />
        ) : activeId === "practice" ? (
          <PracticePage />
        ) : activeId === "favorites" ? (
          <FavoritesPage />
        ) : (
          <PlaceholderPage id={activeId} {...page} />
        )}
      </div>
      <SettingsDrawer />
    </AppShell>
  );
}
