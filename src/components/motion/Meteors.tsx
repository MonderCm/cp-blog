import { useMemo } from "react";

interface MeteorsProps {
  count?: number;
}

/** mulberry32:固定 seed 的伪随机,保证渲染纯函数(lint purity)。 */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 流星雨装饰层:使用时父级需 relative 且 overflow-hidden。 */
export function Meteors({ count = 5 }: MeteorsProps) {
  const meteors = useMemo(() => {
    const rand = seeded(count * 2654435761);
    return Array.from({ length: count }, (_, index) => ({
      id: index,
      top: `${(rand() * 120 - 10).toFixed(1)}%`,
      left: `${(rand() * 120 - 10).toFixed(1)}%`,
      animationDelay: `${(rand() * 3.4).toFixed(2)}s`,
      animationDuration: `${(2.6 + rand() * 1.6).toFixed(2)}s`,
    }));
  }, [count]);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {meteors.map((meteor) => (
        <span
          key={meteor.id}
          className="meteor"
          style={{
            top: meteor.top,
            left: meteor.left,
            animationDelay: meteor.animationDelay,
            animationDuration: meteor.animationDuration,
          }}
        />
      ))}
    </div>
  );
}
