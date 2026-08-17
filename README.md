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

- **比赛聚合** — 三平台近期比赛时间轴、倒计时、平台筛选、收藏与外链打开
- **数据总览** — 三平台 Rating 与合并曲线（CF 段位色带）、评测/难度/算法标签图表
- **练习** — GitHub 风格全年刷题热力图、去重题目列表（难度分着色、无限滚动）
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

### 网页调试

打开 `http://127.0.0.1:1420/#/contests` 即可直接调试 React 页面，源码修改会由 Vite 热更新，不需要重新打包安装包。网页版会通过 Vite 开发代理请求 AtCoder、AtCoder Problems 和牛客，绕过这些站点没有开放浏览器跨域权限的问题；牛客代理会移除浏览器来源头以避免接口返回 `forbid`，代理只在本地 `dev`/`preview` 服务中启用。

网页调试适合验证页面布局、筛选、缓存和数据状态。Tauri 专属能力（SQLite、系统通知、系统浏览器打开链接）仍应使用 `npm run dev:desktop` 验收。

## 构建

```bash
npm run build:desktop    # 生成 Windows NSIS 安装包
```

> 构建需要 Windows 环境 + Rust 工具链 + WebView2，release 编译建议 16GB+ RAM。

## 架构

```
src/
├── app/              # 入口、路由、Provider、主题
├── pages/            # 比赛、数据、练习、收藏页面（设置为右侧抽屉）
├── features/         # 按业务域组织的 hooks、用例、纯逻辑
├── platforms/        # Codeforces / AtCoder / 牛客适配器
├── domain/           # 纯领域模型 (Contest, Rating, Submission 等)
├── infrastructure/   # SQLite、HTTP、repository 实现
└── components/       # 通用 UI 与布局组件
src-tauri/            # Rust 壳、插件、capabilities
```

## 旧版

Web 版 (Next.js + Prisma + PostgreSQL) 已归档在 `web-v1-archive` 标签。
