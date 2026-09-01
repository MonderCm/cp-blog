import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { THEMES, THEME_META, type Theme } from "@/app/theme";
import { Button } from "@/components/ui/Button";

function PaletteIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.83-.44-1.12-.29-.29-.44-.66-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2C19.46 16.39 22 13.89 22 10.83 21.97 6.01 17.46 2 12 2Z" />
      <circle cx="13.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="17.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="12.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ThemeOption({
  theme,
  active,
  onSelect,
}: {
  theme: Theme;
  active: boolean;
  onSelect: (theme: Theme) => void;
}) {
  const meta = THEME_META[theme];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={() => onSelect(theme)}
      className={clsx(
        "flex min-w-0 flex-col gap-2 rounded-lg border p-2.5 text-left transition-colors duration-150",
        active
          ? "border-accent bg-accent-soft"
          : "border-border hover:border-border-strong hover:bg-surface-hover",
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-full flex-col justify-center gap-1.5 rounded-md border border-border bg-[var(--background)] px-2.5 shadow-xs"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--accent)]" />
          <span className="h-1.5 w-12 rounded-full bg-[var(--text-secondary)]" />
          <span className="h-1.5 w-6 rounded-full bg-[var(--text-tertiary)]" />
        </span>
        <span className="h-1.5 w-16 rounded-full bg-[var(--border-strong)]" />
      </span>
      <span className="flex min-w-0 items-center justify-between gap-1">
        <span className="truncate text-xs text-primary">{meta.label}</span>
        <span className="shrink-0 rounded-full border border-border px-1.5 py-px text-[10px] leading-3 text-tertiary">
          {meta.mode === "dark" ? "暗" : "明"}
        </span>
      </span>
    </button>
  );
}

/** 双主题的大卡选择器,供顶栏弹层与设置抽屉共用。 */
export function ThemeGrid({
  value,
  onChange,
  "aria-label": ariaLabel,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
  "aria-label"?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid grid-cols-2 gap-2"
    >
      {THEMES.map((theme) => (
        <ThemeOption
          key={theme}
          theme={theme}
          active={theme === value}
          onSelect={onChange}
        />
      ))}
    </div>
  );
}

/** 顶栏主题入口:调色板按钮 + 绝对定位小弹层,点外部或 Esc 关闭,选中即应用。 */
export function ThemePicker({
  theme,
  onChange,
}: {
  theme: Theme;
  onChange: (theme: Theme) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        rootRef.current &&
        event.target instanceof Node &&
        !rootRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        aria-label="切换主题"
        aria-haspopup="true"
        aria-expanded={open}
        className="size-11 px-0"
        variant="secondary"
        onClick={() => setOpen((current) => !current)}
      >
        <PaletteIcon />
      </Button>
      {open ? (
        <div className="animate-fade-in absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-border bg-surface p-3 shadow-md">
          <p className="px-0.5 pb-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-tertiary">
            界面主题
          </p>
          <ThemeGrid
            aria-label="界面主题"
            value={theme}
            onChange={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
