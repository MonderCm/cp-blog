import { useEffect, useRef } from "react";
import type { ChangeEvent, KeyboardEvent } from "react";
import clsx from "clsx";

interface SearchKbdProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hotkey?: string;
  onHotkeyFocus?: () => void;
}

export function SearchKbd({
  value,
  onChange,
  placeholder,
  hotkey = "⌘K",
  onHotkeyFocus,
}: SearchKbdProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeydown = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        onHotkeyFocus?.();
      }
    };
    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  }, [onHotkeyFocus]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") e.currentTarget.blur();
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="size-4 shrink-0 text-tertiary"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        className={clsx("min-w-0 flex-1 bg-transparent text-sm text-primary", "outline-none placeholder:text-tertiary")}
      />
      <kbd className="rounded-md border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-tertiary">
        {hotkey}
      </kbd>
    </div>
  );
}
