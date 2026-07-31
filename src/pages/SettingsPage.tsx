import type { PlatformId } from "@/domain";
import { useTheme } from "@/app/useTheme";
import { StatePanel } from "@/components/ui/StatePanel";
import { useSettings } from "@/features/settings/useSettings";
import { MAX_LEAD_MINUTES, MIN_LEAD_MINUTES } from "@/features/settings/model";

const PLATFORM_LABELS: Record<PlatformId, string> = {
  codeforces: "Codeforces",
  atcoder: "AtCoder",
  nowcoder: "牛客",
};

const PLATFORM_ORDER: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];

const LOOKAHEAD_OPTIONS = [7, 14, 30] as const;

export function SettingsPage() {
  const { settings, isLoading, error, isSaving, update } = useSettings();
  const { theme, setTheme } = useTheme();

  if (isLoading || !settings) {
    return (
      <StatePanel
        eyebrow="加载中"
        title="正在读取本地设置"
        description="设置保存在本机，不会影响其他设备。"
      />
    );
  }

  if (error) {
    return (
      <StatePanel
        eyebrow="读取失败"
        title="无法读取本地设置"
        description="已回退到默认设置，你可以直接修改后保存。"
      />
    );
  }

  return (
    <main aria-labelledby="settings-title" className="mx-auto w-full max-w-3xl">
      <p className="text-sm text-[var(--accent-text)]">应用设置</p>
      <h1
        id="settings-title"
        className="mt-4 text-4xl tracking-tighter text-[var(--text-primary)] sm:text-5xl"
      >
        平台账号与偏好
      </h1>
      <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-[var(--text-secondary)]">
        配置三个平台的 Handle
        与启用状态，设置比赛同步范围、桌面提醒和界面主题。所有数据只保存在本机。
      </p>

      <section
        aria-label="平台账号"
        className="mt-10 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]"
      >
        {PLATFORM_ORDER.map((platform) => {
          const config = settings.platforms[platform];
          return (
            <div
              key={platform}
              className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-4"
            >
              <div className="min-w-0">
                <p className="text-sm text-[var(--text-primary)]">
                  {PLATFORM_LABELS[platform]}
                </p>
                <input
                  type="text"
                  value={config.handle}
                  disabled={!config.enabled}
                  placeholder={config.enabled ? "输入 Handle" : "未启用"}
                  onChange={(event) =>
                    update((current) => ({
                      ...current,
                      platforms: {
                        ...current.platforms,
                        [platform]: {
                          ...current.platforms[platform],
                          handle: event.target.value,
                        },
                      },
                    }))
                  }
                  className="mt-2 w-full max-w-xs rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] disabled:opacity-50"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(event) =>
                    update((current) => ({
                      ...current,
                      platforms: {
                        ...current.platforms,
                        [platform]: {
                          ...current.platforms[platform],
                          enabled: event.target.checked,
                        },
                      },
                    }))
                  }
                  className="size-4 accent-[var(--accent)]"
                />
                启用
              </label>
            </div>
          );
        })}
      </section>

      <section
        aria-label="同步范围"
        className="mt-6 rounded-2xl border border-[var(--border)] px-5 py-5"
      >
        <p className="text-sm text-[var(--text-primary)]">比赛同步范围</p>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">
          向前聚合多少天的赛程。
        </p>
        <div className="mt-4 inline-flex rounded-xl border border-[var(--border)] p-1">
          {LOOKAHEAD_OPTIONS.map((days) => {
            const active = settings.contestLookaheadDays === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  update((current) => ({
                    ...current,
                    contestLookaheadDays: days,
                  }))
                }
                className={`rounded-lg px-4 py-2 text-sm transition ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                {days} 天
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-label="主题"
        className="mt-6 rounded-2xl border border-[var(--border)] px-5 py-5"
      >
        <p className="text-sm text-[var(--text-primary)]">界面主题</p>
        <p className="mt-1 text-xs text-[var(--text-tertiary)]">
          浅色或深色，刷新后保持。
        </p>
        <div className="mt-4 inline-flex rounded-xl border border-[var(--border)] p-1">
          {(["light", "dark"] as const).map((candidate) => {
            const active = theme === candidate;
            return (
              <button
                key={candidate}
                type="button"
                aria-pressed={active}
                onClick={() => setTheme(candidate)}
                className={`rounded-lg px-4 py-2 text-sm transition ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                {candidate === "light" ? "浅色" : "深色"}
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-label="比赛提醒"
        className="mt-6 rounded-2xl border border-[var(--border)] px-5 py-5"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-[var(--text-primary)]">比赛开始提醒</p>
            <p className="mt-1 text-xs text-[var(--text-tertiary)]">
              在比赛开始前弹出系统通知，避免错过开赛。
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={settings.reminders.enabled}
              onChange={(event) =>
                update((current) => ({
                  ...current,
                  reminders: {
                    ...current.reminders,
                    enabled: event.target.checked,
                  },
                }))
              }
              className="size-4 accent-[var(--accent)]"
            />
            启用
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-xs text-[var(--text-tertiary)]">提前提醒</span>
          <input
            type="number"
            min={MIN_LEAD_MINUTES}
            max={MAX_LEAD_MINUTES}
            value={settings.reminders.leadMinutes}
            disabled={!settings.reminders.enabled}
            onChange={(event) => {
              const parsed = Number(event.target.value);
              const clamped = Number.isFinite(parsed)
                ? Math.min(
                    MAX_LEAD_MINUTES,
                    Math.max(MIN_LEAD_MINUTES, Math.round(parsed)),
                  )
                : MIN_LEAD_MINUTES;
              update((current) => ({
                ...current,
                reminders: {
                  ...current.reminders,
                  leadMinutes: clamped,
                },
              }));
            }}
            className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] disabled:opacity-50"
          />
          <span className="text-xs text-[var(--text-tertiary)]">分钟</span>
        </div>
      </section>

      <p
        aria-live="polite"
        className="mt-6 text-xs text-[var(--text-tertiary)]"
      >
        {isSaving ? "正在保存…" : "修改会自动保存到本机。"}
      </p>
    </main>
  );
}
