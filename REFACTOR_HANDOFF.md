# CP Blog 桌面端重构 · 交接文档（Handoff）

> 执行 AI：云云~（WorkBuddy 重构执行体）
> 更新时间：2026-07-31（GMT+8）
> 适用分支：`desktop-v2`
> 当前门禁：前端完整质量门禁 **146/146 通过**（format / lint / typecheck / unit / vite build 全绿）
> 唯一执行基线：`D:\cp-blog\REFACTOR_PLAN.md`（本文档是它的补充，便于快速接手；两者冲突以 `REFACTOR_PLAN.md` 为准）
> 长期记忆：`D:\cp-blog\.workbuddy\memory\MEMORY.md` 与 `.workbuddy/memory/2026-07-29.md`

---

## 0. 一句话定位

把 `D:\cp-blog` 从 Next.js 多用户竞赛主页，重构成 **Tauri 2 + React + TypeScript + Vite + Tailwind v4 的单用户、本地优先个人 OJ 桌面助手**（产品名 OJ Helper）。第一版平台 Codeforces / AtCoder / 牛客，主导航：比赛 / 数据 / 收藏 / 设置，首发 Windows。

本会话已把**所有不依赖 Rust 联网 + GUI 的代码任务 100% 完成并验证**。剩下的是 P1-02（Tauri 真实编译/窗口/打包）及其下游：**P4-05 的 opener 接线、P6-01 的 Tauri 原生通知、P6-02~P6-06、P7 删旧代码**——全部阻塞在"需要可联网 Windows + GUI/WebView2"。

---

## 1. 进度快照（P0–P7）

| 阶段 | 状态 | 说明 |
| ---- | ---- | ---- |
| P0 重构基线与护栏 | ✅ 完成 | Git 标签 `web-v1-archive` + 分支 `desktop-v2` 均起于 `15bd72d`；契约样本、领域模型、质量门禁就绪 |
| P1 Tauri 桌面骨架 | 🟡 部分 | P1-01/03/04/05 完成；**P1-02（Rust 编译/窗口）阻塞**；P1-06（安装包）阻塞 |
| P2 领域层与本地数据 | ✅ 完成 | SQLite V1 schema、Settings/Favorites/Cache Repository 纯实现 + 契约测试；Node 22 真实 SQLite 关闭重开持久化已验证通过（P2-03/04 不再阻塞） |
| P3 平台适配器 | ✅ 完成 | 三平台 adapter 迁移、能力矩阵、泄漏契约测试 |
| P4 比赛与设置 | ✅ 完成 | 设置页（Handle/启用/同步范围/主题）、比赛聚合/筛选/收藏/安全外链/离线缓存回退/单平台重试 |
| P5 数据工作台 | ✅ 完成 | Rating 概览 + 懒加载曲线、提交增量同步 `platform:id` 去重、练习统计（纯 div 热力图）、最近提交、性能冒烟 |
| P6 桌面能力与发布 | 🟡 部分 | **P6-01 JS 侧已全部完成并测试**（见 §4）；Tauri 原生通知弹出、托盘/图标/NSIS/更新/干净安装均阻塞 |
| P7 旧架构退场 | 🟡 收尾 | P7-02 旧代码已删，P7-03 清理完成，P7-04~P7-06 进行中 |

图例：✅ 完成 / 🟡 进行中（部分完成）/ ⛔ 阻塞。
**结论：当前环境可推进的代码任务已全部做完，门禁 146/146。下一动作只有"在可联网 Windows 环境解锁 P1-02"。**

---

## 2. 不可推翻的技术决策（来自 REFACTOR_PLAN.md §1）

1. 产品定位：单用户、本地优先个人 OJ 桌面助手（非网站）。
2. 首发 Windows；macOS 只保证架构可扩展，不作首版验收。
3. 技术栈：Tauri 2 + React + TS + Vite + Tailwind v4。
4. 本地持久化用 SQLite；轻量 UI 偏好可走本地设置存储。
5. 状态分工：**TanStack Query 管异步数据，Zustand 只管跨页面 UI/设置**；Query 用 `staleTime: Infinity`、禁用隐式重试/聚焦刷新。
6. 第一版平台：Codeforces、AtCoder、牛客；第一版导航：比赛/数据/收藏/设置。
7. 不保留 Next.js 本地服务，不继续用 Prisma/PostgreSQL。
8. 不复制参考项目 `D:\EdgeDownload\oj_helper-main.zip` 的 GPL-3.0 代码/图标/素材，只参考产品边界。
9. 旧代码只通过 Git 标签/分支保留，不在新源码建 `legacy/` 副本。
10. 平台原始响应不得直接进入 UI，统一经领域模型 + 适配器转换。
11. 单个平台失败不得阻断其他平台或整页（用 `Promise.allSettled` 隔离）。

---

## 3. 技术栈与运行命令

- Node：managed 22.22.2（优先）/ 系统 24.15.0；Python：managed 3.13.12。
- 包管理：npm。`npm install` 后所有脚本见 `package.json`。
- 关键脚本：
  - `npm run dev`：Vite 前端开发服务器（默认 `http://127.0.0.1:1420`，与 `tauri.conf.json` 的 `devUrl` 一致）。
  - `npm run build:web` / `npm run build`：vite 生产构建到 `dist/`（Tauri 的 `frontendDist: ../dist`）。
  - `npm run check`：**总门禁** = `format:check` + `lint` + `typecheck`(tsc -b) + `test`(node --test) + `build`；**任何失败都不得把任务标 `[x]`**。
  - `npm run check:rust` = `cargo fmt --check` + `cargo check`（需 Rust 工具链 + 联网）。
  - `npm run dev:desktop` / `build:desktop`：`tauri dev` / `tauri build`（需 GUI/WebView2 + 联网）。
- 测试产物：`.test-dist/`（CommonJS，由 `tsconfig.test.json` 编译 `src` 到 `.test-dist`，测试用 `createRequire` 引用 `../.test-dist/...`）。`.test-dist` 已被排除在源码检查之外。

---

## 4. 代码地图（关键文件 → 职责）

### 前端（已完成，146/146 验证）
- `src/app/`：入口、`App.tsx`（已挂 `useReminderScheduler`）、`providers.tsx`（Query/Zustand）、`useHashNavigation`（哈希路由）、`useTheme`、`store/uiStore`（Zustand 主题/UI）。
- `src/pages/`：`ContestsPage`、`DashboardPage`（数据工作台）、`FavoritesPage`、`SettingsPage`（**含新增「比赛开始提醒」区块**）、`PlaceholderPage`。
- `src/domain/`：纯领域模型 `Contest`/`Profile`/`Rating`/`RatingPoint`/`Submission` 等；`PlatformId` 类型。
- `src/platforms/`：`contracts.ts`（统一 `PlatformAdapter`/`BasePlatformAdapter`）、`capabilityMatrix.ts`、`registry.ts`（适配器单例）、`codeforces|atcoder|nowcoder/adapter.ts`。
- `src/features/`
  - `settings/`：`model.ts`（**新增 `AppSettings.reminders`：默认 `enabled:false, leadMinutes:15`，[1,1440] 钳制，旧数据回退默认**）、`repository.ts`、`localSettingsRepository.ts`、`settingsRepository.ts`（单例当前是 localStorage；**Tauri 接入后应换 `SqliteSettingsRepository`**）、`useSettings.ts`。
  - `contests/`：`contestSync.ts`（聚合+隔离）、`contestCache.ts`、`contestMerge.ts`（单平台重同步 merge）、`contestView.ts`、`openContest.ts`（**安全外链：仅 http/https；Tauri 优先 `plugin:opener|open_url`，失败回退 `window.open`**）、`useContests.ts`（含 `refetchPlatform`）。
  - `ratings/`：`ratingSync.ts`、`ratingChart.ts`、`ratingMerge.ts`、`useRatings.ts`（含 `refetchPlatform`）、`RatingHistoryChart.tsx`（recharts 懒加载独立 chunk）。
  - `submissions/`：`submissionSync.ts`（**`platform:id` 去重、增量 `since` 游标**）、`submissionStats.ts`（AC 按题去重、热力图、verdict/难度/标签统计）、`submissionCache.ts`、`useSubmissions.ts`。
  - `favorites/`：`repository.ts`、`localFavoritesRepository.ts`、`favoritesRepository.ts`（单例当前 localStorage）、`useFavorites.ts`。
  - `reminders/`：
    - `reminderPlan.ts`：纯调度逻辑 `buildReminderPlan` / `nextReminderDelayMs` / `formatReminderMessage`（时间固定 `YYYY-MM-DD HH:mm` 格式化，去 locale 依赖）。
    - `reminderScheduler.ts`：**纯调度器 `createReminderScheduler`**——注入 `now/setTimeout/clearTimeout/send`；调度时捕获待触发条目、计时器到点直接送达，每场至多一次（`fired` 集合防重复），禁用/空计划不排程。
    - `reminderNotify.ts`：**`sendReminder`**——Tauri `plugin:notification|notify` 优先 → Web Notifications → `console`（与 `openContest` 同桥接范式）。
    - `useReminderScheduler.ts`：订阅 `useContests`/`useSettings`，变化时 `update`，卸载 `stop`；已在 `App.tsx` 根挂载。
  - `backup/`：`schema.ts` + `service.ts`（导入导出，严格 schema 校验；**只接受 version 1，写库前整体拒绝非法文件**）。
  - `cache/`、`infrastructure/repositories/`（含 `sqliteSettingsRepository.ts` 等**已实现但未接入单例**）。
- `src/components/`：`layout/AppShell`、`ui/StatePanel`、`charts/`、`stats/PracticeStats.tsx`、`stats/RecentSubmissions.tsx`。
- `tests/`：32 个 `.mjs` 测试（含 `reminder-plan.test.mjs`、`reminder-scheduler.test.mjs` 等）。

### Tauri 壳（已就绪但未编译验证）
- `src-tauri/Cargo.toml`：`tauri` 2 + `tauri-plugin-http` + `tauri-plugin-sql`(sqlite) + serde。**尚无 notification / opener / tray / autostart / updater 依赖**。
- `src-tauri/src/lib.rs`：只注册 `tauri_plugin_http` + `tauri_plugin_sql`（带 V1 迁移 `001_initial.sql`）。**尚无 opener / notification 插件注册**。
- `src-tauri/capabilities/main.json`：core + `http:default`（四平台 HTTPS 白名单）+ `sql:default` + `sql:allow-execute`。**尚无 opener / notification / tray / autostart / updater 权限**。
- `src-tauri/tauri.conf.json`：窗口 `main`（1180×760）、`bundle.targets: ["nsis"]`、`identifier: com.mondercm.ojhelper`。
- `src-tauri/build.rs`、`icons/*`：构建钩子与全套图标（NSIS 用 `icons/icon.ico`）。

> ⚠️ **关键事实**：当前 `src-tauri` 只接了 **http + sql** 两个插件。`openContest.ts` 里的 `plugin:opener|open_url` 与 `reminderNotify.ts` 里的 `plugin:notification|notify` **在 Rust 侧都还没注册**，因此目前即使能编译，`tauri dev` 下这两条 Tauri 路径也会走回退（浏览器 `window.open` / `console`）。这是下个 AI 接手 P1-02 后要补的。

---

## 5. 精确阻塞点：为什么本环境做不了 P1-02

- 沙箱网络代理（`127.0.0.1:7897`）**拒绝转发 `index.crates.io` / `static.rust-lang.org`**，所以 `cargo check`/`cargo build` 拉不到依赖。
- 本环境**无 GUI / WebView2**，`tauri dev`/`tauri build` 无法真正起窗口或生成安装包。
- Rust stable MSVC 工具链本身已装好（`cargo`/`rustc` 1.97.1，路径 `.rustup/toolchains/stable-x86_64-pc-windows-msvc/bin`），但 `rustfmt` 组件未装且无法下载，`cargo fmt` 暂不可验。

**解除条件（给下个 AI）**：在一台**可正常访问 crates.io 的 Windows（含 GUI + WebView2）**上继续。把以下环境验证跑通就算 P1-02 解锁。

---

## 6. 下一个 AI 的续接步骤（操作清单）

> 顺序严格：先解锁 P1-02，再补 opener/notification，最后 P6 收尾与 P7 退场。每完成一个可独立验收的部分，立即：
> 1) 跑 `npm run check` 必须 0 失败；2) 更新 `REFACTOR_PLAN.md` 状态；3) 追加 `.workbuddy/memory/2026-07-29.md`（或当日日记）。**不得伪报完成**——Rust 真实编译/窗口未通过前，P1-02/P1-06 不得标 `[x]`。

### 步骤 A — 验证/解锁 P1-02（Rust 编译 + 窗口）
1. 在联网 Windows 上 `cd src-tauri && cargo check --manifest-path src-tauri/Cargo.toml`（若 `rustfmt` 缺失先 `rustup component add rustfmt`）。
2. 在 `src-tauri/` 跑 `npm run tauri dev`（或 `tauri dev`），确认主窗口 `main` 能起、四页可切换、刷新不丢哈希路由。
3. 验证通过后将 `REFACTOR_PLAN.md` 的 **P1-02 标 `[x]`**；**P1-06（生成 Windows 安装包）** 需 `tauri build` 真正产出 NSIS 安装包并验证安装/启动/卸载后才标 `[x]`。
4. 若 `cargo` 代理问题复现，配置 `~/.cargo/config.toml` 的镜像/代理后再编译。

### 步骤 B — 接入 SQLite 单例（P2 收尾，P4-01 遗留）
- 把 `settingsRepository.ts` / `favoritesRepository.ts` 的单例从 `LocalSettingsRepository` 换为 `SqliteSettingsRepository` / `SqliteFavoritesRepository`（已在 `src/infrastructure/repositories/` 实现）。`useSettings`/`useFavorites` 经接口解耦，页面无需改。换完后跑 `npm run check` + 手动验证重启持久化。

### 步骤 C — P4-05 补 opener 接线（Tauri 侧）
- `Cargo.toml` 加 `tauri-plugin-opener = "2"`；`lib.rs` 注册 `tauri_plugin_opener::init()`；`capabilities/main.json` 加 `"opener:default"` 与 `opener:allow-open-url`。`openContest.ts` 当前已写好 Tauri 优先逻辑，无需改 TS，只验证真实弹出系统浏览器。

### 步骤 D — P6-01 补 Tauri 原生通知（JS 侧已完成，仅差 Rust 接线）
- `Cargo.toml` 加 `tauri-plugin-notification = "2"`；`lib.rs` 注册 `tauri_plugin_notification::init()`；`capabilities/main.json` 加 `"notification:default"` 与 `"notification:allow-notify"`。
- `reminderNotify.ts` 已用 `plugin:notification|notify` 调用，且 `useReminderScheduler` 已挂 `App.tsx`，设置页「比赛开始提醒」区块已就绪。只需验证：启用提醒 → 到时间弹出系统通知、每场一次、刷新不重复。验证通过后将 **P6-01 标 `[x]`**。

### 步骤 E — P6-02~P6-06（按需，首版可裁剪）
- P6-02 托盘 + 开机启动：`tauri-plugin-tray` + `tauri-plugin-autostart`（如首版需要）。
- P6-03 元信息/图标/版本：确认 `tauri.conf.json` 的 `productName`/`version`/`identifier` 与 `icons/icon.ico`。
- P6-04 NSIS 安装器：`bundle.targets: ["nsis"]` 已配，验证 `tauri build` 产物。
- P6-05 自动更新：可延后（Tauri v2 updater 需签名/服务器，首版可不做）。
- P6-06 干净环境安装验证：在 Windows 10/11 干净机安装、启动、卸载。

### 步骤 F — P7 旧架构退场（必须等桌面验收后）
- 严格按 `REFACTOR_PLAN.md` §4.3 与 §9 变更记录，**每替换一个能力先验收再删对应旧模块**：删 `src/app/api/`、`src/app/u/[slug]/`、Prisma、`next.config.ts`、Next 依赖、WatchTarget/报名桥接等。
- P7-04 全量/安装/升级/离线测试；P7-05 发布说明；P7-06 创建桌面版正式 git 标签。
- **不可提前批量删旧代码**；旧版由标签 `web-v1-archive` 保留。

---

## 7. 关键坑与约定（避免重蹈）

1. **不伪报完成**：Rust 真实编译/窗口/打包未通过前，P1-02/P1-06 不得标 `[x]`；P6 其余同理。
2. **不提前删旧代码**：P7 前旧 Next.js/Prisma 代码保持不动，只通过 Git 标签保留。
3. **质量门禁是硬门槛**：`npm run check` 0 失败才能标完成；测试产物在 `.test-dist`，测试用 `createRequire` 引用。
4. **语义化错误**：未参赛 `rating: null`；超时/限流/无权限/格式错误/unsupported 必须结构化返回，不得伪装成 0 或空成功；失败同步可携带上次成功缓存。
5. **去重契约**：提交按 `platform:id` 去重（incoming 覆盖、pending→终态）；同题多次 AC 只计一次按 `platform:problemId`；统计全用纯函数（`submissionStats.ts`）。
6. **`buildReminderPlan` 会丢弃 `remindAt <= now` 的条目**——这是 P6-01 调度器的坑：最初在 fire 时重算 plan 导致"到点条目刚到就被判过期、永不送达"。修复方案是**调度时就捕获 `plan[0]`，计时器触发时直接送达该条目**（见 `reminderScheduler.ts`）。
7. **Tauri 桥接双路径**：`openContest.ts` / `reminderNotify.ts` 都是"Tauri invoke 优先 + 浏览器回退"，任何环境都不应因缺 Tauri 而崩溃。
8. **后台并行 agent 教训**：委派后 51 秒退出零产出的先例——委派任务要尽快验活，无产出即主线接管，勿空等。
9. **迁移矩阵**：`REFACTOR_PLAN.md` §4 列出"提炼后迁移"与"全部重写"，删旧代码前逐条核对。

---

## 8. 验收清单（Acceptance Checklist）

### 当前已达成（本环境可验）
- [x] `npm run check` 全绿（format/lint/typecheck/146 测试/vite build）。
- [x] 三平台比赛聚合、筛选、收藏、安全外链、离线缓存回退、单平台重试。
- [x] 数据工作台：Rating 概览 + 曲线、提交增量同步、练习统计、最近提交。
- [x] 明暗主题、错误边界、加载/空/错/重试状态。
- [x] 提醒 JS 侧：设置项 + 调度器 + 应用接线 + 通知桥，6 个调度测试通过。
- [x] SQLite schema 与 Repository 纯逻辑（Node 22 真实持久化已验）。

### 下一个 AI 需逐项验收（需联网 Windows + GUI）
- [ ] P1-02：`cargo check` 通过；`tauri dev` 起主窗口、四页可切换、刷新不丢路由。
- [ ] P1-06：`tauri build` 产出 NSIS 安装包，安装/启动/卸载正常。
- [ ] P4-05（B/C）：Tauri 下点击比赛链接真正弹出系统浏览器（`opener` 插件已注册 + capability）。
- [ ] P6-01（D）：Tauri 下到点弹出系统通知、每场一次、刷新不重复（`notification` 插件已注册 + capability）。
- [ ] P6-02~P6-06：托盘/开机启动（如需）、NSIS 验证、干净环境安装验证。
- [ ] P7：按迁移矩阵替换并删除旧 Next.js/Prisma 代码；发布说明 + 桌面版正式标签。

---

## 9. 已知风险与待确认

- 依赖审计仍有旧 Next.js/Prisma 相关漏洞（P0-05 已知），随 P7 退场复核，勿擅自 `audit fix --force`。
- `src-tauri` 当前仅 `http + sql` 插件；opener/notification 等插件接入会引入新 cargo 依赖，必须在联网环境编译验证。
- 性能：统计/提交列表渲染有界（最近 20 行、热力图 84 格、窗口内比赛），无需虚拟化；性能冒烟测试已并入门禁（`tests/performance-smoke.test.mjs`）。
- 分支 `desktop-v2` 当前所有改动**未提交**（沿用"完成阶段只更新计划/记忆、不擅自提交"的约定）；真正要提交/打标签等桌面验收与 P7 完成。

---

_以上为 2026-07-29 会话交接快照。下一个 AI 请先读 `REFACTOR_PLAN.md` → `.workbuddy/memory/MEMORY.md` → 当日日记 → 检查 Git 状态，再从 §6 的步骤 A 续接。_
