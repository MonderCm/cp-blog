<div align="center">

# ⚔️ OJ Helper

**单用户本地优先的个人 OJ 助手（纯 Web 应用）**

Codeforces · AtCoder · 牛客 三平台数据聚合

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
- **本地缓存** — 数据缓存在 localStorage，离线可查看上次成功结果，支持单平台独立刷新
- **比赛提醒** — 提前 N 分钟系统通知（Web Notification API，浏览器需授权）
- **明暗主题** — 深色/浅色切换，本地持久化
- **数据导入导出** — 设置与收藏的备份与恢复

## 技术栈

React 19 · TypeScript 5 · Vite 7 · Tailwind CSS 4 · TanStack Query · Zustand · Recharts

## 开发

```bash
npm install
npm run dev              # Vite 前端开发服务器
npm run check            # 完整门禁 (format/lint/typecheck/test/build)
```

### 本地开发

`npm run dev` 启动后打开 `http://127.0.0.1:1420/#/contests` 即可调试页面，源码修改会由 Vite 热更新。AtCoder、AtCoder Problems 和牛客的请求会经 Vite 代理 `/__oj_proxy/*` 转发，绕过这些站点没有开放浏览器跨域权限的问题（牛客代理会移除浏览器来源头以避免接口返回 `forbid`）；代理只在本地 `dev`/`preview` 服务中启用，Codeforces API 自带 CORS，可直连。

## 构建

```bash
npm run build            # tsc + vite build，产出 dist/ 静态资源
```

产物为纯静态资源，可托管到任意静态服务器或 Vercel。注意：生产环境静态托管下，AtCoder、AtCoder Problems（kenkoooo）与牛客的请求没有 `/__oj_proxy/*` 代理，会受 CORS 限制（当前仓库尚无 vercel.json / serverless 等代理配置）；本地 `dev`/`preview` 不受影响。

## 架构

```
src/
├── app/              # 入口、路由、Provider、主题
├── pages/            # 比赛、数据、练习、收藏页面（设置为右侧抽屉）
├── features/         # 按业务域组织的 hooks、用例、纯逻辑
├── platforms/        # Codeforces / AtCoder / 牛客适配器
├── domain/           # 纯领域模型 (Contest, Rating, Submission 等)
├── infrastructure/   # HTTP 客户端与 repository 实现
└── components/       # 通用 UI 与布局组件
```

## 旧版

Web 版 (Next.js + Prisma + PostgreSQL) 已归档在 `web-v1-archive` 标签。
