import { useEffect } from "react";

import { applyTheme } from "@/app/theme";
import { useUiStore } from "@/app/store/uiStore";

export function useTheme() {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  useEffect(() => {
    if (typeof document !== "undefined") {
      applyTheme(theme, document.documentElement);
    }
  }, [theme]);

  return { theme, setTheme };
}
