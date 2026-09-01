export type NavigationId =
  | "hub"
  | "dashboard"
  | "contests"
  | "practice"
  | "oj-favorites"
  | "favorites"
  | "apps";

export interface NavItem {
  id: NavigationId;
  label: string;
  description: string;
}

export interface NavGroup {
  /** 组标题;null 表示顶部无标题区。 */
  title: string | null;
  items: NavItem[];
}

export const NAVIGATION_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [{ id: "hub", label: "总览", description: "个人站门面与状态摘要" }],
  },
  {
    title: "OJ 数据",
    items: [
      { id: "dashboard", label: "数据", description: "Rating 与做题画像" },
      { id: "contests", label: "比赛", description: "近期赛程与提醒" },
      { id: "practice", label: "练习", description: "刷题日历与题目" },
      { id: "oj-favorites", label: "OJ 收藏", description: "收藏的比赛与训练" },
    ],
  },
  {
    title: "应用中心",
    items: [
      { id: "favorites", label: "收藏中心", description: "跨应用收藏（占位）" },
      { id: "apps", label: "应用", description: "Steam · 小黑盒 · bilibili" },
    ],
  },
];

export const NAVIGATION_ITEMS: NavItem[] = NAVIGATION_GROUPS.flatMap(
  (group) => group.items,
);

export function isNavigationId(value: string): value is NavigationId {
  return NAVIGATION_ITEMS.some((item) => item.id === value);
}

export function navigationIdFromHash(hash: string): NavigationId {
  const value = hash.replace(/^#\/?/, "").split("/")[0];
  return isNavigationId(value) ? value : "hub";
}

export function navigationHash(id: NavigationId): string {
  return `#/${id}`;
}
