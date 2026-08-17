import type { ReactNode } from "react";
import clsx from "clsx";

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
  className,
}: StatePanelProps) {
  return (
    <section
      className={clsx(
        "rounded-xl border border-dashed border-border bg-surface-muted p-5",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        {icon ? (
          <div className="grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface text-secondary">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <p className="text-xs font-medium text-accent-text">{eyebrow}</p>
          <h2 className="mt-2 text-sm font-semibold text-primary">{title}</h2>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-tertiary">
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
