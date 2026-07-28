"use client";

import ThemeToggle from "@/components/ThemeToggle";

export type Section = "home" | "submissions" | "contests";

interface Props {
  name: string;
  avatar: string;
  signature: string;
  cfHandle: string;
  atcHandle: string;
  ncHandle: string;
  onEnterSection: (section: Section) => void;
  onOpenSettings?: () => void;
}

const SECTION_ITEMS: Array<{
  id: Section;
  index: string;
  title: string;
  description: string;
  meta: string;
  icon: "overview" | "submissions" | "contests";
  featured?: boolean;
}> = [
  { id: "home", index: "01", title: "训练总览", description: "把 Rating 走势、刷题热力图与阶段洞察放在同一个视图中。", meta: "OVERVIEW", icon: "overview", featured: true },
  { id: "submissions", index: "02", title: "提交记录", description: "按成员、平台和日期回顾提交。", meta: "SUBMISSIONS", icon: "submissions" },
  { id: "contests", index: "03", title: "比赛日程", description: "查看近期赛程与报名状态。", meta: "CONTESTS", icon: "contests" },
];

export default function HomeHero({
  name,
  avatar,
  signature,
  cfHandle,
  atcHandle,
  ncHandle,
  onEnterSection,
  onOpenSettings,
}: Props) {
  const profiles = [
    { platform: "Codeforces", short: "CF", handle: cfHandle, tone: "cf", href: cfHandle ? `https://codeforces.com/profile/${cfHandle}` : undefined },
    { platform: "AtCoder", short: "AtC", handle: atcHandle, tone: "atc", href: atcHandle ? `https://atcoder.jp/users/${atcHandle}` : undefined },
    { platform: "牛客网", short: "NC", handle: ncHandle, tone: "nc", href: ncHandle ? `https://ac.nowcoder.com/acm/contest/profile/${ncHandle}/` : undefined },
  ];
  const connectedCount = profiles.filter((item) => item.handle).length;

  return (
    <div className="app-shell min-h-[100dvh]">
      <header className="workspace-bar">
        <a className="brand-lockup" href="#top" aria-label="CP Workspace 首页">
          <span className="workspace-mark" aria-hidden>CP</span>
          <span className="brand-copy">
            <strong>CP Workspace</strong>
            <small>Competitive programming</small>
          </span>
        </a>

        <div className="header-actions">
          <span className="sync-pill"><span className="status-dot" />数据在线</span>
          {onOpenSettings && (
            <button className="icon-button" onClick={onOpenSettings} title="个人设置" aria-label="个人设置">
              <GearIcon />
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="workspace-main" id="top">
        <section className="command-hero">
          <div className="hero-copy">
            <div className="eyebrow-row">
              <span className="section-kicker">PERSONAL TRAINING SYSTEM</span>
              <span className="hero-version">2026 / LIVE</span>
            </div>
            <h1 className="workspace-title">
              让每一次训练，<br />
              <span>都留下可见的进步。</span>
            </h1>
            <p className="workspace-signature">
              {signature || "把分散在各个平台的数据整理成清晰、连续、可复盘的个人训练档案。"}
            </p>

            <div className="athlete-summary">
              <div className="athlete-identity">
                <div className="profile-avatar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatar} alt={`${name}的头像`} />
                </div>
                <div className="profile-identity">
                  <span className="section-kicker">CURRENT ATHLETE</span>
                  <h2>{name}</h2>
                  <p>{connectedCount === 3 ? "三个平台均已连接" : `已连接 ${connectedCount} / 3 个竞赛平台`}</p>
                </div>
              </div>

              <div className="profile-chip-row" aria-label="已连接竞赛平台">
                {profiles.map((item) => <ProfileChip key={item.short} {...item} />)}
              </div>
            </div>
          </div>

          <div className="workspace-deck" aria-labelledby="workspace-heading">
            <div className="deck-heading">
              <div>
                <span className="section-kicker">WORKSPACE</span>
                <h2 id="workspace-heading">从一个视图开始</h2>
              </div>
              <span className="deck-count">03 VIEWS</span>
            </div>

            <div className="workspace-nav">
              {SECTION_ITEMS.map((item) => (
                <button
                  key={item.id}
                  className="workspace-nav-item"
                  data-featured={item.featured || undefined}
                  onClick={() => onEnterSection(item.id)}
                >
                  <span className="nav-topline">
                    <span className="nav-icon"><SectionIcon kind={item.icon} /></span>
                    <span className="nav-index">{item.index}</span>
                  </span>
                  <span className="nav-body">
                    <span className="nav-meta">{item.meta}</span>
                    <span className="nav-title">{item.title}</span>
                    <span className="nav-description">{item.description}</span>
                  </span>
                  <span className="nav-action">进入模块 <ArrowIcon /></span>
                </button>
              ))}
            </div>

            <div className="deck-status">
              <span><span className="status-dot" />平台数据按需同步</span>
              <span>选择视图后再加载数据</span>
            </div>
          </div>
        </section>

        <footer className="workspace-footer">
          <span>CP Workspace</span>
          <span>Designed for deliberate practice</span>
        </footer>
      </main>
    </div>
  );
}

function ProfileChip({ platform, short, handle, tone, href }: { platform: string; short: string; handle: string; tone: string; href?: string }) {
  const content = (
    <>
      <span className={`platform-dot platform-${tone}`} />
      <strong>{short}</strong>
      <span>{handle ? `@${handle}` : "未连接"}</span>
    </>
  );

  return href ? (
    <a className="profile-chip" href={href} target="_blank" rel="noopener noreferrer" title={`${platform}: ${handle}`}>
      {content}
    </a>
  ) : <span className="profile-chip is-muted">{content}</span>;
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34A1.7 1.7 0 0 0 10.1 3.6V3.5a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87 1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="arrow-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M4 10h11M11 6l4 4-4 4" />
    </svg>
  );
}

function SectionIcon({ kind }: { kind: "overview" | "submissions" | "contests" }) {
  if (kind === "overview") return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></svg>
  );
  if (kind === "submissions") return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M8 5h12M8 12h12M8 19h12" /><circle cx="3.5" cy="5" r="1" fill="currentColor" /><circle cx="3.5" cy="12" r="1" fill="currentColor" /><circle cx="3.5" cy="19" r="1" fill="currentColor" /></svg>
  );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18M8 14h3M13 14h3M8 18h3" /></svg>
  );
}
