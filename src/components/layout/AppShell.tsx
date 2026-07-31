import type { ReactNode } from "react";

import {
  NAVIGATION_ITEMS,
  type NavigationId,
} from "@/app/navigation";
import { NavigationIcon } from "@/components/layout/NavigationIcon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import type { Theme } from "@/app/theme";

interface AppShellProps {
  activeId: NavigationId;
  theme: Theme;
  onNavigate: (id: NavigationId) => void;
  onToggleTheme: () => void;
  children: ReactNode;
}

export function AppShell({
  activeId,
  theme,
  onNavigate,
  onToggleTheme,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-[100dvh] bg-[var(--background)] text-[var(--text-primary)]">
      <div className="mx-auto grid min-h-[100dvh] max-w-[1600px] md:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="hidden border-r border-[var(--border)] px-5 py-6 md:flex md:flex-col">
          <div className="px-3">
            <p className="text-sm text-orange-300">OJ Helper</p>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">Local workspace</p>
          </div>

          <nav aria-label="主导航" className="mt-10 space-y-1">
            {NAVIGATION_ITEMS.map((item) => {
              const active = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={`grid w-full grid-cols-[1.5rem_1fr] gap-3 rounded-xl px-3 py-3 text-left transition active:scale-[0.98] ${
                    active
                      ? "bg-[var(--surface-hover)] text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]"
                  }`}
                  onClick={() => onNavigate(item.id)}
                >
                  <NavigationIcon id={item.id} />
                  <span>
                    <span className="block text-sm">{item.label}</span>
                    <span className="mt-0.5 block text-xs text-[var(--text-tertiary)]">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto px-3 pt-8 text-xs leading-relaxed text-[var(--text-tertiary)]">
            Desktop foundation
            <br />
            Vite + Tauri 2
          </div>
        </aside>

        <div className="min-w-0 pb-24 md:pb-0">
          <header className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5 sm:px-8">
            <div>
              <p className="text-sm text-[var(--text-primary)]">
                {NAVIGATION_ITEMS.find((item) => item.id === activeId)?.label}
              </p>
              <p className="text-xs text-[var(--text-tertiary)]">尚未连接本地数据</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-tertiary)] sm:inline-flex">
                Foundation
              </span>
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            </div>
          </header>

          <div className="px-5 py-7 sm:px-8 sm:py-10">{children}</div>
        </div>
      </div>

      <nav
        aria-label="移动端主导航"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-[var(--border)] bg-[var(--background)] px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      >
        {NAVIGATION_ITEMS.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs transition active:scale-[0.98] ${
                active ? "text-[var(--accent-text)]" : "text-[var(--text-tertiary)]"
              }`}
              onClick={() => onNavigate(item.id)}
            >
              <NavigationIcon id={item.id} />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
