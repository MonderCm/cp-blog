## OJ Helper v0.1.0 — 首个桌面版发布

> 2026-08-30：桌面版（Tauri 2）已停止维护并从代码库移除，项目回归纯 Web 形态。

本版本将项目从 Next.js 多用户竞赛主页重构为 Tauri 2 单用户本地桌面助手。

### 包含功能

- **比赛聚合**：Codeforces / AtCoder / 牛客三平台近期比赛，日期分组、平台筛选、收藏、安全外链
- **数据工作台**：当前/最高 Rating 与段位、历史曲线、84 天提交热力图、难度/标签统计、最近提交
- **本地优先**：SQLite 持久化，离线可查看上次成功缓存，单平台独立刷新
- **比赛提醒**：提前 N 分钟系统通知（可配置，需 Tauri 运行环境）
- **明暗主题**：深色/浅色切换，本地持久化
- **数据导入导出**：设置与收藏的备份恢复（V1 schema）

### 技术栈

Tauri 2 · React 19 · TypeScript 5 · Vite 7 · Tailwind CSS 4 · TanStack Query · Zustand · SQLite · Recharts

### 已知限制

- 仅支持 Windows 平台（macOS 架构可扩展，未做首版验收）
- 牛客不支持 profile 与 submissions（无稳定公开 API）
- `tauri build` release 编译需 16GB+ RAM
- 托盘、开机启动、自动更新尚未实现
- 原 Web 版功能（多用户、视奸、动态壁纸、报名扩展）不在桌面版范围内

### 旧版

Web 版（Next.js + Prisma + PostgreSQL）已归档在 `web-v1-archive` 标签，提交 `15bd72d`。
