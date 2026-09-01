import clsx from "clsx";

interface PingDotProps {
  tone?: "success" | "warning" | "danger";
}

const tones = {
  success: { kernel: "bg-success", ring: "var(--success)" },
  warning: { kernel: "bg-warning", ring: "var(--warning)" },
  danger: { kernel: "bg-danger", ring: "var(--danger)" },
} as const;

/** 状态呼吸点:内核实心 + 外圈 .ping-ring 扩散,色随 tone。 */
export function PingDot({ tone = "success" }: PingDotProps) {
  const t = tones[tone];
  return (
    <span aria-hidden className="relative inline-block size-2.5">
      <span className="ping-ring" style={{ background: t.ring }} />
      <span
        className={clsx("relative block size-full rounded-full", t.kernel)}
      />
    </span>
  );
}
