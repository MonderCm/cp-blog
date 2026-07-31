<div align="center">

# ⚔️ OJ Helper

**单用户本地优先的个人 OJ 桌面助手**

Codeforces · AtCoder · 牛客 三平台数据聚合

[![Tauri](https://img.shields.io/badge/Tauri-2-ffc131?logo=tauri)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)

</div>

---

## 功能

- **比赛聚合** — 三平台近期比赛、日期分组、平台筛选、收藏与外链打开
- **数据工作台** — 当前/最高 Rating、段位、历史曲线、提交热力图、难度/标签统计、最近提交
- **本地缓存** — 离线可查看上次成功结果，支持单平台独立刷新
- **比赛提醒** — 提前 N 分钟系统通知（可配置）
- **明暗主题** — 深色/浅色切换，本地持久化
- **数据导入导出** — 设置与收藏的备份与恢复

## 技术栈

Tauri 2 · React 19 · TypeScript 5 · Vite 7 · Tailwind CSS 4 · TanStack Query · Zustand · SQLite · Recharts

## 开发

```bash
npm install
npm run dev              # Vite 前端开发服务器
npm run dev:desktop      # Tauri 桌面窗口
npm run check            # 完整门禁 (format/lint/typecheck/test/build)
```

## 构建

```bash
npm run build:desktop    # 生成 Windows NSIS 安装包
```

> 构建需要 Windows 环境 + Rust 工具链 + WebView2，release 编译建议 16GB+ RAM。

## 架构

```
src/
├── app/              # 入口、路由、Provider、主题
├── pages/            # 比赛、数据、收藏、设置页面
├── features/         # 按业务域组织的 hooks、用例、纯逻辑
├── platforms/        # Codeforces / AtCoder / 牛客适配器
├── domain/           # 纯领域模型 (Contest, Rating, Submission 等)
├── infrastructure/   # SQLite、HTTP、repository 实现
└── components/       # 通用 UI 与布局组件
src-tauri/            # Rust 壳、插件、capabilities
```

## 旧版

Web 版 (Next.js + Prisma + PostgreSQL) 已归档在 `web-v1-archive` 标签。
