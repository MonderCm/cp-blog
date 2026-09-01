export const THEME_STORAGE_KEY = "oj-helper-theme";

export const THEMES = ["midnight", "mint"] as const;

export type Theme = (typeof THEMES)[number];

export interface ThemeMeta {
  label: string;
  mode: "light" | "dark";
}

export const THEME_META: Record<Theme, ThemeMeta> = {
  midnight: { label: "Midnight Indigo", mode: "dark" },
  mint: { label: "Mint Paper", mode: "light" },
};

export function isTheme(value: string | null): value is Theme {
  return value === "midnight" || value === "mint";
}

/* 历史主题(第一轮 7 套)按明暗迁移到新双主题。 */
const LEGACY_THEME_MODE: Record<string, "light" | "dark"> = {
  discord: "dark",
  "tokyo-night": "dark",
  terraria: "dark",
  "vercel-light": "light",
  "everforest-light": "light",
  matcha: "light",
  "mint-lab": "light",
  light: "light",
  dark: "dark",
};

/** 旧存储值按明暗迁移;无效或缺失回落 midnight。 */
export function readStoredTheme(storage: Pick<Storage, "getItem">): Theme {
  const stored = storage.getItem(THEME_STORAGE_KEY);
  if (isTheme(stored)) return stored;
  const mode = stored ? LEGACY_THEME_MODE[stored] : undefined;
  return mode === "light" ? "mint" : "midnight";
}

export function applyTheme(theme: Theme, root: HTMLElement): void {
  root.dataset.theme = theme;
  root.style.colorScheme = THEME_META[theme].mode;
}
