import type { Metadata } from "next";
import { JetBrains_Mono, DM_Sans } from "next/font/google";
import "./globals.css";
import BackgroundProvider from "@/components/BackgroundProvider";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "CP Blog",
  description: "Codeforces 与 AtCoder 竞赛刷题记录",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // 水合前直接应用白天/黑夜主题。旧 system 值只迁移一次，之后保持用户点击的明确选择。
  const noFlashScript = `
    (function() {
      var root = document.documentElement;
      var theme = 'light';
      try {
        var saved = localStorage.getItem('cp-blog-theme');
        theme = saved === 'light' || saved === 'dark'
          ? saved
          : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        localStorage.setItem('cp-blog-theme', theme);
        localStorage.removeItem('cp-blog-bg');
        localStorage.removeItem('cp-blog-background');
      } catch (e) {
        theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      root.dataset.themeMode = theme;
      root.dataset.theme = theme;
      root.classList.toggle('dark', theme === 'dark');
      root.style.colorScheme = theme;
    })();
  `;

  // 前进/后退回到本站时页面可能是缓存快照(bfcache 或 disk cache),React 水合会
  // 卡死导致全页按钮失灵。必须放内联脚本(React 之外)自动刷新一次,sessionStorage
  // 防死循环。pageshow 覆盖 bfcache 恢复(该场景不重新执行脚本,只触发事件)。
  const bfReloadScript = `
    (function() {
      try {
        var nav = performance.getEntriesByType('navigation')[0];
        if (nav && nav.type === 'back_forward') {
          if (!sessionStorage.getItem('cp-bf-reload')) {
            sessionStorage.setItem('cp-bf-reload', '1');
            location.reload();
            return;
          }
        }
        sessionStorage.removeItem('cp-bf-reload');
        window.addEventListener('pageshow', function(e) {
          if (e.persisted) location.reload();
        });
      } catch (e) {}
    })();
  `;

  return (
    <html
      lang="zh-CN"
      className={`${dmSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
        <script dangerouslySetInnerHTML={{ __html: bfReloadScript }} />
      </head>
      <body className="min-h-full text-foreground">
        <BackgroundProvider />
        <div className="app-noise" aria-hidden />
        <main className="relative z-10 min-h-[100dvh]">{children}</main>
      </body>
    </html>
  );
}
