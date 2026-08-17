import type { ButtonHTMLAttributes } from "react";
import clsx from "clsx";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md";
}

const variants = {
  primary:
    "bg-[linear-gradient(135deg,var(--accent),var(--accent-hover))] text-accent-contrast shadow-[0_2px_10px_var(--accent-glow)] hover:brightness-105",
  secondary:
    "border border-border bg-surface text-primary shadow-xs hover:border-border-strong hover:bg-surface-hover",
  ghost: "text-secondary hover:bg-surface-hover hover:text-primary",
} as const;

const sizes = {
  sm: "min-h-8 px-3 text-xs",
  md: "min-h-10 px-4 text-sm",
} as const;

export function Button({
  className,
  variant = "secondary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
