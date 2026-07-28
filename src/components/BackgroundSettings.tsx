"use client";

/**
 * 背景设置已收敛为顶部白天/黑夜按钮。
 * 保留空组件仅用于兼容旧引用，后续可在确认无外部依赖时删除文件。
 */
export default function BackgroundSettings({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">页面背景请使用顶部的白天 / 黑夜按钮切换。</p>
      <button type="button" className="w-full rounded-lg px-4 py-2 text-sm" style={{ background: "var(--surface-bg)" }} onClick={onClose}>
        关闭
      </button>
    </div>
  );
}
