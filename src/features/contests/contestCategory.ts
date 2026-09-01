import type { Contest, PlatformId } from "../../domain";

export interface CategorySpec {
  id: string;
  label: string;
}

/* 每平台的分级清单（"其他" 恒在末位兜底）。 */
export const PLATFORM_CATEGORIES: Record<PlatformId, CategorySpec[]> = {
  codeforces: [
    { id: "div1", label: "Div. 1" },
    { id: "div2", label: "Div. 2" },
    { id: "div3", label: "Div. 3" },
    { id: "div4", label: "Div. 4" },
    { id: "educational", label: "Educational" },
    { id: "global", label: "Global" },
    { id: "other", label: "其他" },
  ],
  atcoder: [
    { id: "abc", label: "ABC" },
    { id: "arc", label: "ARC" },
    { id: "agc", label: "AGC" },
    { id: "abc-like", label: "同类赛" },
    { id: "other", label: "其他" },
  ],
  nowcoder: [
    { id: "weekly", label: "周赛" },
    { id: "monthly", label: "月赛" },
    { id: "challenge", label: "挑战赛" },
    { id: "other", label: "其他" },
  ],
};

export const OTHER_CATEGORY: CategorySpec = { id: "other", label: "其他" };

function categoriesOf(platform: PlatformId): CategorySpec[] {
  return PLATFORM_CATEGORIES[platform] ?? [OTHER_CATEGORY];
}

function normalize(name: string): string {
  return name.toLowerCase();
}

/* ---- Codeforces: Div. N / Educational / Global ---- */
function categorizeCodeforces(name: string): string {
  const lower = normalize(name);
  const div = lower.match(/div\.?\s*([1-4])/);
  if (div) return `div${div[1]}`;
  if (lower.includes("educational")) return "educational";
  if (lower.includes("global")) return "global";
  return "other";
}

/* ---- AtCoder: ABC / ARC / AGC / 同类赛（ABC 前缀变体） ---- */
function categorizeAtCoder(name: string): string {
  const lower = normalize(name);
  // 全称（AtCoder Grand Contest 等）与缩写（AGC 072 / AGC072）都识别
  if (/grand\s*contest|agc[\s\d-]/i.test(lower)) return "agc";
  if (/regular\s*contest|arc[\s\d-]/i.test(lower)) return "arc";
  if (/beginner\s*contest|abc[\s\d-]/i.test(lower)) return "abc";
  // ABC 同款赛制:heuristic 与 hue/ahc 等衍生赛
  if (/heuristic|ahc|hue[\s\d-]/i.test(lower)) return "abc-like";
  return "other";
}

/* ---- 牛客: 周赛 / 月赛 / 挑战赛 ---- */
function categorizeNowcoder(name: string): string {
  if (name.includes("周赛")) return "weekly";
  if (name.includes("月赛")) return "monthly";
  if (name.includes("挑战赛")) return "challenge";
  return "other";
}

/**
 * 按平台从比赛名解析分级；未知/无法解析回落 "other"。
 * 纯字符串逻辑,可独立单测。
 */
export function categorizeContest(contest: Contest): string {
  const known = categoriesOf(contest.platform).map((spec) => spec.id);
  let id: string;
  switch (contest.platform) {
    case "codeforces":
      id = categorizeCodeforces(contest.name);
      break;
    case "atcoder":
      id = categorizeAtCoder(contest.name);
      break;
    case "nowcoder":
      id = categorizeNowcoder(contest.name);
      break;
    default:
      id = "other";
  }
  return known.includes(id) ? id : "other";
}

/** 分级显示名;未知 id 回落 "其他"。 */
export function categoryLabel(platform: PlatformId, id: string): string {
  const spec = categoriesOf(platform).find((category) => category.id === id);
  return spec?.label ?? OTHER_CATEGORY.label;
}
