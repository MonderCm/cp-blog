import clsx from "clsx";

interface MarqueeProps {
  items: string[];
  /** 一轮滚动时长(秒),默认 36。 */
  speedSeconds?: number;
  className?: string;
}

/** 无缝跑马灯:内容渲染两份 + 两侧 mask 渐隐。 */
export function Marquee({ items, speedSeconds = 36, className }: MarqueeProps) {
  const row = (hidden: boolean) => (
    <div
      aria-hidden={hidden || undefined}
      className="flex shrink-0 items-center gap-4 pr-4"
    >
      {items.map((item, index) => (
        <div key={`${index}-${item}`} className="flex items-center gap-4">
          <span className="font-mono text-xs text-secondary">{item}</span>
          <span aria-hidden className="text-xs text-accent">
            ✦
          </span>
        </div>
      ))}
    </div>
  );
  return (
    <div
      className={clsx(
        "overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]",
        className,
      )}
    >
      <div
        className="flex w-max animate-marquee"
        style={{ animationDuration: `${speedSeconds}s` }}
      >
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
