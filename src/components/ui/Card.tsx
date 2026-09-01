import type { HTMLAttributes, PointerEvent } from "react";
import clsx from "clsx";

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "div" | "section" | "li" | "article";
  /** 悬停时描边加深并轻微浮起,用于可交互的行/卡片。 */
  interactive?: boolean;
  /** 悬停聚光:光斑跟随指针,坐标写入宿主 --mx/--my(.spotlight-host)。 */
  spotlight?: boolean;
  /** 玻璃拟态底,替代默认 bg-surface 实底(可与 spotlight、interactive 叠加)。 */
  glass?: boolean;
}

export function Card({
  as: Tag = "div",
  interactive = false,
  spotlight = false,
  glass = false,
  className,
  onPointerMove,
  ...props
}: CardProps) {
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    onPointerMove?.(event);
    if (!spotlight) return;
    const host = event.currentTarget;
    const rect = host.getBoundingClientRect();
    host.style.setProperty(
      "--mx",
      `${((event.clientX - rect.left) / rect.width) * 100}%`,
    );
    host.style.setProperty(
      "--my",
      `${((event.clientY - rect.top) / rect.height) * 100}%`,
    );
  };
  return (
    <Tag
      onPointerMove={handlePointerMove}
      className={clsx(
        "rounded-xl border border-border",
        glass ? "glass" : "bg-surface shadow-rest",
        interactive &&
          "transition-[border-color,box-shadow,transform] duration-150 hover:border-border-strong hover:shadow-lift hover:-translate-y-0.5",
        spotlight && "spotlight-host",
        className,
      )}
      {...props}
    />
  );
}
