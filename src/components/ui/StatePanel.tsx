import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";

interface StatePanelProps {
  eyebrow: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
}

export function StatePanel({
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
  icon,
  className = "",
}: StatePanelProps) {
  return (
    <section
      className={`rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-6 ${className}`}
    >
      <div className="flex items-start gap-4">
        {icon ? (
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border)] text-[var(--text-secondary)]">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <p className="text-xs text-[var(--accent-text)]">{eyebrow}</p>
          <h2 className="mt-2 text-base text-[var(--text-primary)]">{title}</h2>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[var(--text-tertiary)]">
            {description}
          </p>
          {actionLabel && onAction ? (
            <Button className="mt-5" onClick={onAction}>
              {actionLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
