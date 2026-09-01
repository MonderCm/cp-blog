interface FlowBarProps {
  /** 0-100 的进度;缺省表示 indeterminate(固定 64% 宽流动)。 */
  value?: number;
  /** 内条改用 accent 斜纹底,仍保留流动位移。 */
  striped?: boolean;
}

/** 流动进度条:外轨 surface-muted,内条 .flow-bar-inner 渐变流动。 */
export function FlowBar({ value, striped = false }: FlowBarProps) {
  const progress =
    typeof value === "number" ? Math.min(100, Math.max(0, value)) : null;
  return (
    <div
      role="progressbar"
      aria-valuenow={progress ?? undefined}
      className="h-2 overflow-hidden rounded-full bg-surface-muted"
    >
      <span
        className="flow-bar-inner"
        style={{
          width: progress === null ? "64%" : `${progress}%`,
          ...(striped
            ? {
                backgroundImage:
                  "repeating-linear-gradient(45deg, var(--accent) 0 10px, color-mix(in srgb, var(--accent) 70%, var(--accent-text)) 10px 20px)",
              }
            : null),
        }}
      />
    </div>
  );
}
