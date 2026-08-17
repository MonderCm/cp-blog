import type { HTMLAttributes } from "react";
import clsx from "clsx";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "li" | "article";
  /** 悬停时描边加深并轻微浮起,用于可交互的行/卡片。 */
  interactive?: boolean;
}

export function Card({
  as: Tag = "div",
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <Tag
      className={clsx(
        "rounded-xl border border-border bg-surface shadow-xs",
        interactive &&
          "transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
