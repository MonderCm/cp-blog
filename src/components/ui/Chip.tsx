import clsx from "clsx";

interface ChipProps {
  label: string;
  active: boolean;
  failed?: boolean;
  onClick: () => void;
  /** 覆盖选中态配色(如平台品牌色);默认强调色。 */
  activeClass?: string;
}

/** 单选筛选胶囊,选中态用弱强调底色 + 强调描边。 */
export function Chip({ label, active, failed, onClick, activeClass }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={clsx(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-150 active:scale-[0.97]",
        active
          ? clsx(
              "font-medium",
              activeClass ?? "border-accent bg-accent-soft text-accent-text",
            )
          : "border-border text-secondary hover:bg-surface-hover hover:text-primary",
      )}
    >
      {label}
      {failed ? (
        <span aria-label="同步失败" className="size-1.5 rounded-full bg-danger" />
      ) : null}
    </button>
  );
}
