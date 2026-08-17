import { create } from "zustand";

import { readStoredTheme, THEME_STORAGE_KEY, type Theme } from "@/app/theme";

interface UiState {
  sidebarCompact: boolean;
  setSidebarCompact: (compact: boolean) => void;
  toggleSidebarCompact: () => void;
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

function initialTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  try {
    return readStoredTheme(window.localStorage);
  } catch {
    return "dark";
  }
}

function persistTheme(theme: Theme): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage may be unavailable in restricted WebViews; session still works.
  }
}

export const useUiStore = create<UiState>((set, get) => ({
  sidebarCompact: false,
  setSidebarCompact: (sidebarCompact) => set({ sidebarCompact }),
  toggleSidebarCompact: () =>
    set((state) => ({ sidebarCompact: !state.sidebarCompact })),
  settingsOpen: false,
  openSettings: () => set({ settingsOpen: true }),
  closeSettings: () => set({ settingsOpen: false }),
  theme: initialTheme(),
  setTheme: (theme) => {
    persistTheme(theme);
    set({ theme });
  },
  toggleTheme: () => {
    const next: Theme = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },
}));
