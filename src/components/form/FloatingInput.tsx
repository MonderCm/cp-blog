import type { InputHTMLAttributes } from "react";
import clsx from "clsx";

interface FloatingInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function FloatingInput({ label, className, ...props }: FloatingInputProps) {
  return (
    <div className="relative">
      <input
        placeholder=" "
        className={clsx(
          "peer w-full rounded-lg border border-border bg-surface-muted",
          "px-3 pt-5 pb-1.5 text-sm text-primary outline-none transition",
          "placeholder-transparent focus:border-accent focus:ring-2",
          "focus:ring-[color-mix(in_srgb,var(--accent)_18%,transparent)]",
          className,
        )}
        {...props}
      />
      <label
        className={clsx(
          "pointer-events-none absolute left-3 top-1.5 text-xs text-tertiary",
          "transition-all duration-150 ease-soft",
          "peer-focus:top-1 peer-focus:text-[10.5px] peer-focus:text-accent",
          "peer-[:not(:placeholder-shown)]:top-1 peer-[:not(:placeholder-shown)]:text-[10.5px]",
        )}
      >
        {label}
      </label>
    </div>
  );
}
