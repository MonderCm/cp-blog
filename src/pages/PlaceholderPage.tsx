import type { NavigationId } from "@/app/navigation";
import { StatePanel } from "@/components/ui/StatePanel";

interface PlaceholderPageProps {
  id: NavigationId;
  title: string;
  description: string;
  items: readonly string[];
}

export function PlaceholderPage({
  id,
  title,
  description,
  items,
}: PlaceholderPageProps) {
  return (
    <main aria-labelledby={`${id}-title`} className="mx-auto w-full max-w-6xl">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section>
          <p className="text-sm text-[var(--accent-text)]">Module foundation</p>
          <h1
            id={`${id}-title`}
            className="mt-4 text-4xl tracking-tighter text-[var(--text-primary)] sm:text-5xl"
          >
            {title}
          </h1>
          <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        </section>

        <section
          aria-label={`${title}首版范围`}
          className="divide-y divide-[var(--border)] border-y border-[var(--border)]"
        >
          {items.map((item, index) => (
            <div key={item} className="grid grid-cols-[2rem_1fr] gap-3 py-4">
              <span className="font-mono text-xs text-[var(--text-tertiary)]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {item}
              </p>
            </div>
          ))}
        </section>
      </div>

      <div className="mt-14">
        <StatePanel
          eyebrow="Empty state"
          title="还没有可展示的数据"
          description="这个模块尚未连接 Repository。后续接入时会补齐加载、空数据、局部错误、缓存与重试状态。"
        />
      </div>
    </main>
  );
}
