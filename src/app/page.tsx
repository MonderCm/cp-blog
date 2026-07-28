import Link from "next/link";
import { getVisitorSlug } from "@/lib/visitor";
import CreateSpaceButton from "@/components/CreateSpaceButton";
import ThemeToggle from "@/components/ThemeToggle";

const FEATURES = [
  { index: "01", title: "聚合训练数据", description: "统一查看 Codeforces、AtCoder 与牛客的 Rating、提交和比赛。" },
  { index: "02", title: "建立复盘节奏", description: "用趋势、热力图与算法标签识别稳定进步和训练盲区。" },
  { index: "03", title: "拥有个人空间", description: "每个空间独立保存资料与训练视图，访问路径清晰可分享。" },
];

export default async function LandingPage() {
  const visitor = await getVisitorSlug();

  return (
    <div className="app-shell min-h-[100dvh]">
      <header className="workspace-bar">
        <div className="brand-lockup">
          <span className="workspace-mark" aria-hidden>CP</span>
          <span className="brand-copy">
            <strong>CP Workspace</strong>
            <small>Competitive programming</small>
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="workspace-main">
        <section className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow-row">
              <span className="section-kicker">ONE PLACE FOR DELIBERATE PRACTICE</span>
              <span className="hero-version">PERSONAL / FOCUSED</span>
            </div>
            <h1 className="workspace-title">
              把训练数据，<br /><span>变成自己的成长系统。</span>
            </h1>
            <p className="workspace-signature">
              不再来回翻找多个竞赛平台。将 Rating、提交记录、刷题热力图和比赛日程收拢到一个真正属于你的训练工作台。
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {visitor ? (
                <Link href={`/u/${visitor}`} className="primary-action !mt-0">
                  进入我的空间 <ArrowIcon />
                </Link>
              ) : (
                <CreateSpaceButton />
              )}
              <span className="text-[11px] text-muted-foreground">创建只会在你明确确认后发生</span>
            </div>
          </div>

          <aside className="profile-panel" aria-label="产品能力">
            <div className="profile-panel-top">
              <div className="profile-identity">
                <span className="section-kicker">WORKSPACE PRINCIPLES</span>
                <h2>专注训练，不制造噪音</h2>
                <p>清晰、克制、可追溯</p>
              </div>
            </div>
            <div className="profile-connections p-2">
              {FEATURES.map((item) => (
                <div className="profile-row" key={item.index}>
                  <span className="profile-platform-mark platform-atc">{item.index}</span>
                  <span className="profile-platform-copy">
                    <strong>{item.title}</strong>
                    <small className="!font-sans !whitespace-normal !leading-4">{item.description}</small>
                  </span>
                </div>
              ))}
            </div>
            <div className="profile-sync-note"><span className="status-dot" />轻量、响应式、支持系统主题</div>
          </aside>
        </section>
      </main>
    </div>
  );
}

function ArrowIcon() {
  return (
    <svg className="arrow-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M4 10h11M11 6l4 4-4 4" />
    </svg>
  );
}
