import { useState } from "react";

import type { DifficultyBucketStat } from "@/features/submissions/submissionStats";

interface DifficultyMiniBarsProps {
  data: DifficultyBucketStat[];
}

/**
 * 难度分布迷你柱状图:每 100 分一桶一列,列高按 solved/max 归一,柱色随
 * solved 占比加深（accent 派生）。列数不定,横向排开、禁收缩;空数据不渲染。
 */
export function DifficultyMiniBars({ data }: DifficultyMiniBarsProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  if (data.length === 0) return null;

  const max = Math.max(...data.map((row) => row.solved), 1);

  return (
    <div className="flex h-28 items-end" role="img" aria-label="各难度档已解决题数">
      {data.map((row) => {
        const ratio = max > 0 ? row.solved / max : 0;
        const height = Math.max(row.solved > 0 ? 6 : 2, Math.round(ratio * 100));
        const key = String(row.bucket);
        const isHovered = hovered === key;
        return (
          <div
            key={key}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            onMouseEnter={() => setHovered(key)}
            onMouseLeave={() => setHovered(null)}
          >
            <span
              className={`font-mono text-[11px] tabular-nums transition-opacity ${isHovered ? "opacity-100" : "opacity-70"}`}
            >
              {row.solved}
            </span>
            <div
              className={`w-full max-w-8 rounded-t-md transition-opacity ${isHovered ? "opacity-100" : "opacity-80"}`}
              style={{
                height: `${height}%`,
                background: `color-mix(in srgb, var(--accent) ${50 + 50 * ratio}%, transparent)`,
              }}
              title={`难度 ${row.bucket}：solved ${row.solved} · attempted ${row.attempted}`}
            />
            <span className="text-[10px] whitespace-nowrap text-tertiary">
              {row.bucket}
            </span>
          </div>
        );
      })}
    </div>
  );
}
