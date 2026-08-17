import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface DrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** 为 true 时面板加宽(640px),用于两栏布局。 */
  wide?: boolean;
}

/** 右侧滑入抽屉:遮罩点击或 ESC 关闭。 */
export function Drawer({ open, title, onClose, children, wide }: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div
        aria-hidden="true"
        className="animate-fade-in absolute inset-0 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-drawer-in absolute inset-y-0 right-0 flex w-full flex-col border-l border-border bg-surface shadow-md ${
          wide ? "max-w-[640px]" : "max-w-[380px]"
        }`}
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-5">
          <h2 className="text-sm font-semibold text-primary">{title}</h2>
          <button
            type="button"
            aria-label="关闭"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-md text-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-primary"
          >
            <svg
              aria-hidden="true"
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {children}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
