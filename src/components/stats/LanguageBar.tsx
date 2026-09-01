import type { LanguageStat } from "@/features/submissions/languageStats";

interface LanguageBarProps {
  segments: LanguageStat[];
}

/* accent 系之后接图表数据色（非 UI 语义色,允许硬编码）。 */
const EXTRA_COLORS = [
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#84cc16",
  "#94a3b8",
];

function segmentColor(index: number): string {
  if (index === 0) return "var(--accent)";
  if (index === 1) return "var(--accent-text)";
  return EXTRA_COLORS[(index - 2) % EXTRA_COLORS.length];
}

/**
 * 语言占比条 + 图例:上方为按 pct 宽度切分的横向堆叠条,下方逐项
 * 「色点 语言 xx%」;完整计数放在 title 上。空数据不渲染。
 */
export function LanguageBar({ segments }: LanguageBarProps) {
  if (segments.length === 0) return null;

  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {segments.map((segment, index) => (
          <div
            key={segment.language}
            className="h-full"
            style={{ width: `${segment.pct}%`, background: segmentColor(index) }}
            title={`${segment.language} · ${segment.count}`}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {segments.map((segment, index) => (
          <li
            key={segment.language}
            className="flex items-center gap-1.5 text-xs text-tertiary"
            title={`${segment.language} · ${segment.count} 次`}
          >
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: segmentColor(index) }}
            />
            {segment.language} {segment.pct}%
          </li>
        ))}
      </ul>
    </div>
  );
}
