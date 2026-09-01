import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  /** 支持 ReactNode 以便传入 StaggerText 等动画标题。 */
  title: ReactNode;
  titleId?: string;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}

/** 页面统一头部:机甲风眉题(绿块 + mono 大写代号)/ 标题 / 描述,右侧放操作。 */
export function PageHeader({
  eyebrow,
  title,
  titleId,
  description,
  meta,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="flex items-center gap-1.5 font-mono text-xs font-semibold tracking-[0.18em] text-accent-text uppercase">
          <span className="size-1.5 bg-accent" />
          {eyebrow}
        </p>
        <h1
          id={titleId}
          className="mt-2 text-2xl font-semibold tracking-tight text-primary sm:text-3xl"
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-secondary">
            {description}
          </p>
        ) : null}
        {meta ? <p className="mt-2 text-xs text-tertiary">{meta}</p> : null}
      </div>
      {actions ? <div className="shrink-0">{actions}</div> : null}
    </div>
  );
}
