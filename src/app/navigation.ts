export const NAVIGATION_ITEMS = [
  {
    id: "contests",
    label: "比赛",
    description: "近期赛程与提醒",
  },
  {
    id: "dashboard",
    label: "数据",
    description: "Rating 与做题画像",
  },
  {
    id: "practice",
    label: "练习",
    description: "刷题日历与题目",
  },
  {
    id: "favorites",
    label: "收藏",
    description: "比赛与训练计划",
  },
] as const;

export type NavigationId = (typeof NAVIGATION_ITEMS)[number]["id"];

export function isNavigationId(value: string): value is NavigationId {
  return NAVIGATION_ITEMS.some((item) => item.id === value);
}

export function navigationIdFromHash(hash: string): NavigationId {
  const value = hash.replace(/^#\/?/, "").split("/")[0];
  return isNavigationId(value) ? value : "contests";
}

export function navigationHash(id: NavigationId): string {
  return `#/${id}`;
}
