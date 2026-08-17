import type { ReactNode } from "react";
import clsx from "clsx";

import { NAVIGATION_ITEMS, type NavigationId } from "@/app/navigation";
import { NavigationIcon } from "@/components/layout/NavigationIcon";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useUiStore } from "@/app/store/uiStore";
import { isTauriRuntime } from "@/features/settings/settingsRepository";
import type { Theme } from "@/app/theme";

/* 运行环境在会话内不会变化,模块级判定一次即可。 */
const TAURI = isTauriRuntime();
const STORAGE_MODE = TAURI
  ? "数据保存在本机 · SQLite"
  : "浏览器模式 · localStorage";
const RUNTIME_LABEL = TAURI ? "桌面端" : "浏览器";

function GearIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.09A1.7 1.7 0 0 0 9 19.35a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.07 14H3v-4h.09A1.7 1.7 0 0 0 4.65 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63a1.7 1.7 0 0 0 1-1.56V3h4v.09A1.7 1.7 0 0 0 15 4.65a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.93 10H21v4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
    </svg>
  );
}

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
  const openSettings = useUiStore((state) => state.openSettings);

  return (
    <div className="min-h-[100dvh] text-primary">
      <div className="mx-auto grid min-h-[100dvh] max-w-[1600px] md:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="hidden border-r border-border px-5 py-6 md:flex md:flex-col">
          <div className="flex items-center gap-2 px-3">
            <span className="grid size-7 place-items-center rounded-md bg-[linear-gradient(135deg,var(--accent),var(--accent-hover))] text-xs font-semibold text-accent-contrast shadow-[0_2px_8px_var(--accent-glow)]">
              OJ
            </span>
            <span>
              <span className="block text-sm font-semibold text-primary">
                OJ Helper
              </span>
              <span className="block text-xs text-tertiary">三平台刷题助手</span>
            </span>
          </div>

          <nav aria-label="主导航" className="mt-10 space-y-1">
            {NAVIGATION_ITEMS.map((item) => {
              const active = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "relative grid w-full grid-cols-[1.5rem_1fr] items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors duration-150 active:scale-[0.98]",
                    active
                      ? "bg-accent-soft text-accent-text"
                      : "text-secondary hover:bg-surface-muted hover:text-primary",
                  )}
                  onClick={() => onNavigate(item.id)}
                >
                  {active ? (
                    <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent" />
                  ) : null}
                  <NavigationIcon id={item.id} />
                  <span>
                    <span
                      className={clsx(
                        "block text-sm",
                        active ? "font-medium" : undefined,
                      )}
                    >
                      {item.label}
                    </span>
                    <span
                      className={clsx(
                        "mt-0.5 block text-xs",
                        active ? "text-accent-text/80" : "text-tertiary",
                      )}
                    >
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto space-y-3">
            <button
              type="button"
              onClick={openSettings}
              className="grid w-full grid-cols-[1.5rem_1fr] items-center gap-3 rounded-lg px-3 py-2 text-left text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-primary active:scale-[0.98]"
            >
              <GearIcon />
              <span>
                <span className="block text-sm">设置</span>
                <span className="mt-0.5 block text-xs text-tertiary">
                  账号与偏好
                </span>
              </span>
            </button>
            <div className="px-3 font-mono text-[11px] tracking-wider text-tertiary">
              OJ Helper · v0.1.0
            </div>
          </div>
        </aside>

        <div className="min-w-0 pb-24 md:pb-0">
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/75 px-5 backdrop-blur-md sm:px-8">
            <div>
              <p className="text-sm font-medium text-primary">
                {NAVIGATION_ITEMS.find((item) => item.id === activeId)?.label}
              </p>
              <p className="text-xs text-tertiary">{STORAGE_MODE}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-secondary sm:inline-flex">
                <span className="size-1.5 rounded-full bg-success shadow-[0_0_0_3px_var(--success-soft)]" />
                {RUNTIME_LABEL}
              </span>
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
              <button
                type="button"
                aria-label="打开设置"
                onClick={openSettings}
                className="grid size-10 place-items-center rounded-lg text-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-primary active:scale-[0.95] md:hidden"
              >
                <GearIcon />
              </button>
            </div>
          </header>

          <div className="px-5 py-6 sm:px-8 sm:py-8">{children}</div>
        </div>
      </div>

      <nav
        aria-label="移动端主导航"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-background/85 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {NAVIGATION_ITEMS.map((item) => {
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? "page" : undefined}
              className={clsx(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs transition-colors duration-150 active:scale-[0.96]",
                active ? "font-medium text-accent-text" : "text-tertiary",
              )}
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
