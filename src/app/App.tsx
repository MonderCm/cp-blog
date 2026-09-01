import { useMemo } from "react";

import { useHashNavigation } from "@/app/useHashNavigation";
import { useTheme } from "@/app/useTheme";
import { AppShell } from "@/components/layout/AppShell";
import { SettingsDrawer } from "@/components/settings/SettingsDrawer";
import { AppsPage } from "@/pages/AppsPage";
import { ContestsPage } from "@/pages/ContestsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { FavoritesPage } from "@/pages/FavoritesPage";
import { HubPage } from "@/pages/HubPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";
import { PracticePage } from "@/pages/PracticePage";
import { useReminderScheduler } from "@/features/reminders/useReminderScheduler";

const pageDefinitions = {
  hub: {
    title: "总览",
    description: "个人站门面：OJ 数据与各应用状态，一目了然。",
    items: ["OJ 三平台状态摘要", "应用中心入口", "本机数据统计"],
  },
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
  "oj-favorites": {
    title: "OJ 收藏",
    description: "收藏的比赛统一放在这里，只存在本机。",
    items: ["收藏比赛", "训练状态与备注", "本地持久化和数据导出"],
  },
  favorites: {
    title: "收藏中心",
    description: "跨应用的收藏聚合入口，先占位等待各应用接入。",
    items: ["收藏聚合视图", "按应用分组", "与各应用数据联动"],
  },
  apps: {
    title: "应用中心",
    description: "聚合你在各平台的足迹。接入数据前先占位。",
    items: ["Steam 游戏库", "小黑盒游戏成绩", "bilibili 投稿与追番"],
  },
} as const;

export function App() {
  const { activeId, navigate } = useHashNavigation();
  const { theme, setTheme } = useTheme();
  useReminderScheduler();
  const page = useMemo(() => pageDefinitions[activeId], [activeId]);

  return (
    <AppShell
      activeId={activeId}
      theme={theme}
      onNavigate={navigate}
      onThemeChange={setTheme}
    >
      <div key={activeId} className="animate-fade-in">
        {activeId === "hub" ? (
          <HubPage />
        ) : activeId === "contests" ? (
          <ContestsPage />
        ) : activeId === "dashboard" ? (
          <DashboardPage />
        ) : activeId === "practice" ? (
          <PracticePage />
        ) : activeId === "oj-favorites" ? (
          <FavoritesPage />
        ) : activeId === "apps" ? (
          <AppsPage />
        ) : (
          <PlaceholderPage id={activeId} {...page} />
        )}
      </div>
      <SettingsDrawer />
    </AppShell>
  );
}
