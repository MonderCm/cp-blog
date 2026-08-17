import { useState, type ReactNode } from "react";
import clsx from "clsx";

import type { PlatformId } from "@/domain";
import { useTheme } from "@/app/useTheme";
import { useUiStore } from "@/app/store/uiStore";
import { Drawer } from "@/components/ui/Drawer";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useSettings } from "@/features/settings/useSettings";
import { isTauriRuntime } from "@/features/settings/settingsRepository";
import { MAX_LEAD_MINUTES, MIN_LEAD_MINUTES } from "@/features/settings/model";

const PLATFORMS: { id: PlatformId; label: string; placeholder: string }[] = [
  { id: "codeforces", label: "Codeforces", placeholder: "输入 Handle" },
  { id: "atcoder", label: "AtCoder", placeholder: "输入 Handle" },
  { id: "nowcoder", label: "牛客", placeholder: "输入 UID" },
];

const PLATFORM_DOTS: Record<PlatformId, string> = {
  codeforces: "bg-cf",
  atcoder: "bg-atc",
  nowcoder: "bg-nc",
};

const LOOKAHEAD_OPTIONS = [7, 14, 30] as const;

const inputClass =
  "w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-primary outline-none placeholder:text-tertiary transition-colors duration-150 focus:border-accent disabled:opacity-50";

type Category = "account" | "contests" | "appearance" | "about";

const CATEGORIES: { id: Category; label: string; icon: ReactNode }[] = [
  {
    id: "account",
    label: "账号绑定",
    icon: (
      <svg
        aria-hidden="true"
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5" />
      </svg>
    ),
  },
  {
    id: "contests",
    label: "比赛偏好",
    icon: (
      <svg
        aria-hidden="true"
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <rect x="4" y="5" width="16" height="15" rx="2" />
        <path d="M4 10h16M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    id: "appearance",
    label: "外观",
    icon: (
      <svg
        aria-hidden="true"
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19" />
      </svg>
    ),
  },
  {
    id: "about",
    label: "关于",
    icon: (
      <svg
        aria-hidden="true"
        className="size-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8v.01" />
      </svg>
    ),
  },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="not-first:mt-6">
      <h3 className="font-mono text-[11px] font-medium tracking-[0.14em] text-tertiary uppercase">
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Switch({
  checked,
  onChange,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  "aria-label": string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-150",
        checked ? "bg-accent" : "bg-border-strong",
      )}
    >
      <span
        className={clsx(
          "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-xs transition-transform duration-150",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}

function AboutRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-secondary">{label}</span>
      <span className="text-primary">{value}</span>
    </div>
  );
}

/** 设置抽屉:左侧分类导航 + 右侧内容(账号 / 比赛 / 外观 / 关于),修改自动保存。 */
export function SettingsDrawer() {
  const settingsOpen = useUiStore((state) => state.settingsOpen);
  const closeSettings = useUiStore((state) => state.closeSettings);
  const { settings, isSaving, update } = useSettings();
  const { theme, setTheme } = useTheme();
  const [category, setCategory] = useState<Category>("account");
  const desktop = isTauriRuntime();

  return (
    <Drawer wide open={settingsOpen} title="设置" onClose={closeSettings}>
      {!settings ? (
        <p className="text-sm text-tertiary">正在读取本地设置…</p>
      ) : (
        <div className="flex h-full">
          <nav
            aria-label="设置分类"
            className="w-36 shrink-0 space-y-1 border-r border-border py-2 pr-3"
          >
            {CATEGORIES.map(({ id, label, icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                aria-current={category === id ? "true" : undefined}
                className={clsx(
                  "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150",
                  category === id
                    ? "bg-surface-hover font-medium text-primary"
                    : "text-secondary hover:bg-surface-muted hover:text-primary",
                )}
              >
                {icon}
                {label}
              </button>
            ))}
          </nav>

          <div className="min-w-0 flex-1 overflow-y-auto pl-5">
            {category === "account" ? (
              <Section title="账号绑定">
                <div className="space-y-4">
                  {PLATFORMS.map(({ id, label, placeholder }) => (
                    <label key={id} className="block">
                      <span className="flex items-center gap-2 text-sm font-medium text-primary">
                        <span
                          className={clsx(
                            "size-2 rounded-full",
                            PLATFORM_DOTS[id],
                          )}
                        />
                        {label}
                      </span>
                      <input
                        type="text"
                        value={settings.platforms[id].handle}
                        placeholder={placeholder}
                        onChange={(event) =>
                          update((current) => ({
                            ...current,
                            platforms: {
                              ...current.platforms,
                              [id]: {
                                ...current.platforms[id],
                                handle: event.target.value,
                              },
                            },
                          }))
                        }
                        className={clsx("mt-2 font-mono", inputClass)}
                      />
                    </label>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-tertiary">
                  留空表示不看这个平台的数据;比赛日历不受影响。
                </p>
              </Section>
            ) : null}

            {category === "contests" ? (
              <Section title="比赛偏好">
                <div className="space-y-5">
                  <div>
                    <p className="text-sm font-medium text-primary">同步范围</p>
                    <p className="mt-1 text-xs text-tertiary">
                      往后看多少天的比赛。
                    </p>
                    <div className="mt-3">
                      <SegmentedControl
                        aria-label="比赛同步范围"
                        options={LOOKAHEAD_OPTIONS.map((days) => ({
                          value: days,
                          label: `${days} 天`,
                        }))}
                        value={settings.contestLookaheadDays}
                        onChange={(days) =>
                          update((current) => ({
                            ...current,
                            contestLookaheadDays: days,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-primary">
                          开赛提醒
                        </p>
                        <p className="mt-1 text-xs text-tertiary">
                          比赛开始前弹出系统通知。
                        </p>
                      </div>
                      <Switch
                        aria-label="开赛提醒"
                        checked={settings.reminders.enabled}
                        onChange={(enabled) =>
                          update((current) => ({
                            ...current,
                            reminders: { ...current.reminders, enabled },
                          }))
                        }
                      />
                    </div>
                    {settings.reminders.enabled ? (
                      <div className="mt-3 flex items-center gap-2 text-xs text-tertiary">
                        提前
                        <input
                          type="number"
                          min={MIN_LEAD_MINUTES}
                          max={MAX_LEAD_MINUTES}
                          value={settings.reminders.leadMinutes}
                          onChange={(event) => {
                            const parsed = Number(event.target.value);
                            const clamped = Number.isFinite(parsed)
                              ? Math.min(
                                  MAX_LEAD_MINUTES,
                                  Math.max(
                                    MIN_LEAD_MINUTES,
                                    Math.round(parsed),
                                  ),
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
                          className={clsx("w-20", inputClass)}
                        />
                        分钟
                      </div>
                    ) : null}
                  </div>
                </div>
              </Section>
            ) : null}

            {category === "appearance" ? (
              <Section title="外观">
                <p className="text-sm font-medium text-primary">界面主题</p>
                <div className="mt-3">
                  <SegmentedControl
                    aria-label="界面主题"
                    options={[
                      { value: "light", label: "浅色" },
                      { value: "dark", label: "深色" },
                    ]}
                    value={theme}
                    onChange={(candidate) => setTheme(candidate)}
                  />
                </div>
              </Section>
            ) : null}

            {category === "about" ? (
              <Section title="关于">
                <div className="space-y-2">
                  <AboutRow label="应用" value="OJ Helper" />
                  <AboutRow label="版本" value="v0.1.0" />
                  <AboutRow
                    label="运行模式"
                    value={desktop ? "桌面端" : "浏览器"}
                  />
                  <AboutRow
                    label="存储方式"
                    value={desktop ? "SQLite" : "localStorage"}
                  />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-tertiary">
                  所有数据仅保存在本机。
                </p>
              </Section>
            ) : null}

            <p aria-live="polite" className="mt-8 text-xs text-tertiary">
              {isSaving ? "正在保存…" : "修改会自动保存到本机。"}
            </p>
          </div>
        </div>
      )}
    </Drawer>
  );
}
