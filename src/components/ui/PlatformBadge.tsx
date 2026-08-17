import type { PlatformId } from "@/domain";

/** 平台品牌配色的统一出口:徽章/竖条/文字/chip 选中态都从这里取,保持全站同源。 */
export const PLATFORM_UI: Record<
  PlatformId,
  {
    label: string;
    badge: string;
    bar: string;
    text: string;
    dot: string;
    chipActive: string;
  }
> = {
  codeforces: {
    label: "Codeforces",
    badge: "bg-cf-soft text-cf-text",
    bar: "bg-cf",
    text: "text-cf-text",
    dot: "bg-cf",
    chipActive: "border-cf bg-cf-soft text-cf-text",
  },
  atcoder: {
    label: "AtCoder",
    badge: "bg-atc-soft text-atc-text",
    bar: "bg-atc",
    text: "text-atc-text",
    dot: "bg-atc",
    chipActive: "border-atc bg-atc-soft text-atc-text",
  },
  nowcoder: {
    label: "牛客",
    badge: "bg-nc-soft text-nc-text",
    bar: "bg-nc",
    text: "text-nc-text",
    dot: "bg-nc",
    chipActive: "border-nc bg-nc-soft text-nc-text",
  },
};

export function PlatformBadge({ platform }: { platform: PlatformId }) {
  const ui = PLATFORM_UI[platform];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-sm px-2 py-0.5 text-xs font-medium ${ui.badge}`}
    >
      {ui.label}
    </span>
  );
}
