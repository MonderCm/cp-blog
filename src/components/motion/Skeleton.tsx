import clsx from "clsx";

/** 扫光骨架块:宽高由 className 指定(如 h-4 w-32)。 */
export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} aria-hidden />;
}
