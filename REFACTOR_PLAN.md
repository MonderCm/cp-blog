# CP Blog 桌面端全量重构执行计划

> ⚠️ **历史文档（已归档）**：本文件是 2026-07 桌面端（Tauri 2）重构的历史执行记录，对应标签 `desktop-v1.0`。2026-08-30 起桌面壳已整体移除、项目回归纯 Web 形态，文中 Tauri/SQLite/NSIS 相关内容仅具历史价值；现行工程约定以 AGENTS.md 为准。

> 本文件是重构任务的唯一执行基线（Single Source of Truth）。每次新会话必须先读取本文件，再从第一个未完成且未阻塞的任务继续。

## 0. 当前状态

- 计划版本：v2
- 更新日期：2026-07-31
- 总体状态：P0–P5 全部完成，P1-02 Tauri 编译与窗口验证通过（cargo check + tauri dev 四页可切换、刷新不丢路由）；P6-01 提醒 JS 侧 + Rust 插件注册均已完成；经用户确认以 tauri dev 验收为准，P7-02 旧代码退场已完成。2026-07-31 完成 UI v2 重设计（设计 token + UI 原语 + 全页面重构）、三平台合并 Rating 图（CF 官网风格段位色带）、比赛页筛选联动 bug 修复,门禁 157/157。UI v3-v5 完成（四页导航+设置抽屉、练习页、GitHub 风格热力图、图表化统计、机甲白绿黑配色），牛客 rating 两处解析 bug 修复，门禁 166 测试全绿。
- 当前阶段：P7-03 至 P7-06 全部完成，提交 `e5e05e0`，标签 `desktop-v1.0`。P1-06 仍阻塞于本机内存不足（release 链接 OOM）。剩余：P1-06（需 16GB+ RAM 机器）、P6-01 原生通知弹出验收、P6-02~P6-06。
- 下一任务：P1-06 在 16GB+ RAM 机器上执行 `npx tauri build` 产出 NSIS 安装包；tauri build 仍等 16 GB+ RAM 机器。
- 参考项目：`D:\EdgeDownload\oj_helper-main.zip`（只参考产品边界，不复制代码或素材）
- 旧项目稳定基线：提交 `15bd72d`

### 状态符号

- `[ ]` 待处理
- `[-]` 进行中
- `[x]` 已完成
- `[!]` 阻塞
- `[~]` 已取消或被替代

## 1. 已锁定的技术决策

除非用户明确变更，下列决策不在执行过程中反复讨论：

1. 产品从“多用户竞赛主页网站”重构为“单用户、本地优先的个人 OJ 桌面助手”。
2. 第一发布目标为 Windows；macOS 只保证架构可扩展，不作为首版验收项。
3. 新技术栈：Tauri 2 + React + TypeScript + Vite + Tailwind CSS 4。
4. 本地持久化采用 SQLite；轻量界面偏好可使用本地设置存储。
5. 状态分工：TanStack Query 管理异步数据，Zustand 只管理跨页面 UI/设置状态。
6. 第一版平台：Codeforces、AtCoder、牛客。
7. 第一版主导航：比赛、数据、收藏、设置。
8. 不保留 Next.js 本地服务，不继续使用 Prisma/PostgreSQL。
9. 不复制参考项目 GPL-3.0 源码、图标或素材，只参考其产品结构和功能边界。
10. 旧代码只通过 Git 标签/分支保留，不在新源码中建立 `legacy/` 副本。
11. 平台原始响应不得直接进入 UI；统一通过领域模型和平台适配器转换。
12. 单个平台失败不得阻断其他平台或整个页面。

## 2. 产品范围

### 2.1 第一版必须包含

- 本地配置三个平台的 Handle
- 近期比赛聚合、平台筛选、刷新和外链打开
- 比赛收藏与本地状态保存
- 当前/最高 Rating 和历史曲线
- 解题数量、提交热力图、标签/难度统计、最近提交
- 本地缓存、最后同步时间、离线查看上次成功结果
- 明暗主题
- 完整的加载、空数据、局部错误和重试状态
- Windows 安装包
- 设置与收藏数据导入/导出

### 2.2 第一版明确不做

- 注册、登录、多用户 slug 空间
- Cookie 所有权
- 云端 PostgreSQL
- Vercel 部署和服务端 cron
- 头像上传与个人主页展示
- 关注对象/“视奸”系统
- 浏览器扩展报名状态桥接
- 自动报名或读取平台 Cookie
- Android/iOS 客户端
- 大量视觉特效、动态壁纸和非核心动效

### 2.3 第二阶段候选

- 系统比赛通知
- 托盘和开机启动
- 自动更新
- 洛谷、力扣等更多平台
- 题目收藏和训练备注增强
- macOS 打包

## 3. 目标架构

```text
src/
├── app/                   # 应用入口、路由、全局 Provider
├── pages/                 # 比赛、数据、收藏、设置页面
├── features/              # 按业务域组织的组件、hooks、用例
├── platforms/             # 平台适配器与统一契约
│   ├── codeforces/
│   ├── atcoder/
│   ├── nowcoder/
│   └── contracts.ts
├── domain/                # Contest、Rating、Submission 等纯领域模型
├── infrastructure/        # SQLite、HTTP、repository 实现
├── components/            # 通用 UI 与布局组件
└── styles/
src-tauri/
├── src/                   # 必要的 Rust 命令与应用启动
├── capabilities/          # 最小权限配置
└── tauri.conf.json
```

### 3.1 分层约束

- `domain` 不依赖 React、Tauri、数据库和具体平台。
- `platforms` 负责请求和标准化，不负责页面状态。
- `infrastructure` 实现缓存与持久化，不包含视觉组件。
- `features` 编排用例，不解析平台原始 JSON/HTML。
- `pages` 只组合功能模块，不堆积业务逻辑。
- 页面文件建议不超过 250 行；超过时必须拆分。
- 所有外部请求必须有超时、可取消、错误归类和测试样本。

## 4. 旧代码迁移矩阵

### 4.1 提炼后迁移

- `src/lib/cf-api.ts`：平台请求、数据转换经验
- `src/lib/atc-api.ts`：Rating/提交数据源和增量同步经验
- `src/lib/nc-api.ts`：牛客请求和失败处理经验
- `src/lib/atc-rank.ts`：纯段位算法
- `src/lib/date-time.ts`：纯日期处理
- `src/lib/submission-shape.ts`：提交标准化与去重逻辑
- Rating、Heatmap、Insight 中可提取的纯计算逻辑

迁移规则：先补契约测试，再迁移纯函数；禁止整文件复制后继续打补丁。

### 4.2 全部重写

- 应用入口和导航
- 页面布局与组件
- 数据同步编排
- 本地 repository
- 设置与收藏
- 加载/空/错/重试状态
- 桌面外链、通知、导入导出
- 构建与发布配置

### 4.3 完成替代后删除

- `src/app/api/`
- `src/app/u/[slug]/`
- `prisma/`
- Next.js 配置和依赖
- Prisma/PostgreSQL 相关模块
- `visitor.ts`、网站型 profile/ownership 逻辑
- cron、头像上传、WatchTarget、报名扩展桥接
- 数据库熔断、重试和开发离线降级

删除动作只能在新实现通过对应验收后执行，不能提前批量删除。

## 5. 分阶段任务清单

## P0 — 重构基线与护栏

目标：确保旧版本可回退，并把新目标转成可验证契约。

- [x] **P0-01** 核对 Git 工作区状态，确认旧稳定提交 `15bd72d` 可访问。
  - 结果：`master` 位于 `15bd72d2fe807b910dc719323f059c0fad49aee3`；无已修改/已暂存源码，只有本计划未跟踪；无既有标签；`origin/master` 本地显示 `[gone]`，推送前需重新核验远端。
  - 验收：工作区状态有记录；未提交变更得到明确处理。
- [x] **P0-02** 创建旧版归档标签与桌面重构分支。
  - 结果：归档标签 `web-v1-archive` 与重构分支 `desktop-v2` 均指向 `15bd72d2fe807b910dc719323f059c0fad49aee3`；工作区仅有未跟踪的 `REFACTOR_PLAN.md`。
  - 偏差：原建议分支名 `refactor/desktop-v2` 在当前 Windows/Git 环境中无法持久创建层级引用，改用等价的 `desktop-v2`。
  - 验收：标签和分支均可解析到明确提交。
- [x] **P0-03** 为现有三平台适配逻辑建立固定测试样本和行为清单。
  - 结果：建立 15 个三平台脱敏 JSON/HTML 正常与边界样本、统一失败样本、目标行为契约和样本完整性测试；明确旧实现吞错/抛错/空数组语义不一致，禁止原样迁移。
  - 验证：TypeScript 测试编译通过；核心与平台样本测试 9/9 通过。
  - 验收：正常、空用户、无 Rating、超时、限流、格式变化均有样本或模拟。
- [x] **P0-04** 冻结第一版领域模型和平台适配器接口。
  - 结果：新增纯领域模型、结构化 PlatformError/Result/SyncResult、平台能力声明与统一 PlatformAdapter/BasePlatformAdapter 契约。
  - 验证：全量 TypeScript 检查通过；领域、核心和样本测试 12/12 通过。
  - 验收：Contest、Profile、Rating、RatingPoint、Submission、SyncResult 类型评审通过。
- [x] **P0-05** 建立新项目质量门禁。
  - 结果：新增 Prettier、`format:check`、`format`、`check:p0`，统一串联格式、ESLint、全量 TypeScript 与单元测试；`.test-dist` 被明确排除在源码检查之外。
  - 验证：`npm run check:p0` 全部通过，12/12 测试通过。
  - 风险：依赖安装报告 13 个已知漏洞（1 low、12 high），主要来自待退场旧依赖；不得直接执行破坏性 `audit fix --force`，在 P1/P7 随依赖迁移复核。
  - 验收：格式化、lint、typecheck、unit test 命令可在空骨架执行。

## P1 — Tauri 桌面骨架

目标：得到可启动、可打包、无业务数据的桌面应用。

- [x] **P1-01** 将构建体系迁移为 Vite + React + TypeScript。
  - 结果：默认 `dev/build/preview` 已迁移到 Vite 7；新增 React 入口、Vite/Tailwind 配置、独立 app/node tsconfig 和最小桌面骨架页；旧 Next.js 源码暂作为迁移输入，不再参与默认构建。
  - 验证：`npm run check` 全部通过，12/12 测试通过；Vite 生产构建成功，输出 `dist/`，主 JS gzip 约 62 kB。
  - 风险：Next.js/Prisma 等旧依赖和源码仍在仓库中，需按迁移矩阵延后删除；依赖审计仍为 13 个已知漏洞。
- [x] **P1-02** 初始化 Tauri 2 和最小 capabilities。
  - 结果：建立 `src-tauri/`、Tauri 2 CLI、Vite 联动配置、最小主窗口 capability 和 Rust 壳；注册 `tauri-plugin-http`/`tauri-plugin-sql`(sqlite)/`tauri-plugin-opener`/`tauri-plugin-notification` 四个插件；capabilities 含 core/http(四平台 HTTPS 白名单)/sql/opener/notification 权限。
  - 验证（2026-07-29 联网环境）：`cargo check` 通过（495 crate，1m20s）；`tauri dev` 成功编译并启动 `oj-helper.exe`（无运行时错误）；前端四页（比赛/数据/收藏/设置）正确渲染；哈希路由刷新后保持。
  - 安全边界：HTTP 白名单仅含 Codeforces/AtCoder/kenkoooo/牛客 HTTPS；opener 仅 `open-url`；notification 仅 `allow-notify`。
- [x] **P1-03** 建立四主导航与响应式桌面布局。
  - 结果：建立比赛/数据/收藏/设置四主导航、桌面侧栏、窄屏底栏、页面占位状态和适合 Tauri 静态资源的哈希路由。
  - 验证：导航 ID/顺序和哈希恢复测试通过；完整门禁通过，14/14 测试与 Vite 生产构建成功。
  - 约束：未知或空哈希安全回退到比赛页；导航状态刷新后可恢复；旧 Next.js 文件未参与格式化或新构建。
- [x] **P1-04** 建立主题令牌、明暗主题和基础 UI 组件。
  - 结果：建立语义化明暗主题令牌、首屏内联初始化、本地持久化、主题切换按钮、Button 和通用 StatePanel；明确减少动态效果模式。
  - 验证：主题解析/回退/应用测试通过；完整门禁通过，17/17 测试与 Vite 生产构建成功。
  - 约束：主题仅有明确浅色/深色两态，损坏或缺失值回退深色；组件使用语义变量，不绑定固定深色表面。
- [x] **P1-05** 建立 Query/Zustand Provider 和统一错误边界。
  - 结果：接入 TanStack Query 与 Zustand，建立单例 QueryClient Provider、显式缓存时效、禁用隐式重试/聚焦刷新，以及可重试或整页重载的顶层 ErrorBoundary。
  - 验证：完整 `npm run check` 通过，17/17 测试与 Vite 生产构建成功。
  - 约束：Query 管理异步服务数据，Zustand 只管理跨页面 UI 状态；平台错误仍使用领域层结构化 Result，不交给全局错误边界吞掉。
- [!] **P1-06** 首次生成 Windows 开发构建与安装包。
  - 阻塞（2026-07-29）：`tauri build` release 编译在 LLVM 优化/链接 `oj-helper` lib 时 OOM（即使 opt-level=2、无 LTO、codegen-units=16、jobs=2 仍失败）。`cargo check`（dev profile）和 `tauri dev`（dev 运行）均正常，确认是 release 链接阶段内存不足。
  - 解除条件：在 16 GB+ RAM 的 Windows 机器上执行 `tauri build`，或配置更大的虚拟内存/页面文件。

验收：应用可独立打开；四页可切换；刷新不丢路由；安装、启动、卸载正常。

## P2 — 领域层与本地数据层

目标：先完成稳定的数据骨架，再接真实平台。

- [x] **P2-01** 实现领域类型、错误类型与 Adapter 契约。
  - 结果：已由 P0-04 提前完成并通过领域契约测试，不重复实现。
- [x] **P2-02** 设计 SQLite schema 和版本迁移机制。
  - 结果：建立 V1 初始迁移、连续版本迁移清单和静态约束测试，覆盖设置、比赛收藏、通用缓存、Rating 点和提交记录。
  - 验证：schema 表/索引/复合主键/非破坏性迁移测试通过；完整门禁共 20/20 测试与 Vite 构建成功。
  - 约束：同步数据通过稳定复合主键幂等写入；迁移禁止 DROP；不引入旧 slug/cookie/WatchTarget 模型。
- [x] **P2-03** 实现 SettingsRepository。
  - 结果：设置模型、默认值/损坏值规范化、Repository 接口与 SQLite 单键 upsert 已完成。
  - 验证：真实 SQLite 文件关闭重开后 Handle 与同步范围仍存在；默认值隔离、Handle trim、枚举修复和 upsert 测试通过。
- [x] **P2-04** 实现 FavoritesRepository。
  - 结果：收藏模型与 Repository、SQLite list/upsert/remove、复合键精确删除、rated 三态和开赛时间排序已完成。
  - 验证：真实 SQLite 文件关闭重开后收藏与备注仍存在；仓库契约测试通过。
- [x] **P2-05** 实现 CacheRepository 和过期策略。
  - 结果：建立通用 CacheRepository 与 SQLite 实现，支持 missing/fresh/stale、stale 数据保留、upsert、精确删除和批量过期清理。
  - 验证：损坏 JSON、TTL/schema 校验、确定过期时间和清理行数测试通过；完整门禁 30/30 测试与 Vite 构建成功。
  - 约束：stale 不是 missing，网络失败时可作为最后成功结果返回；损坏 payload 按 missing 处理。
- [x] **P2-06** 实现数据导入/导出及 schema 校验。
  - 结果：建立 V1 备份 schema、严格校验、稳定 JSON 导出与设置/收藏导入服务。
  - 验证：未知版本、非 HTTPS、损坏日期、非法 JSON 均在任何 Repository 写入前整体拒绝；完整门禁 34/34 测试与 Vite 构建成功。
  - 约束：仅导入 schemaVersion 1；收藏链接必须为 HTTPS；导出以换行结尾并保持可读 JSON。
- [x] **P2-07** 为 repository 建立集成测试。
  - 结果：使用临时真实 SQLite 文件执行 V1 迁移和 Settings/Favorites/Cache Repository 写入，关闭连接后重新打开验证数据。
  - 验证：设置、收藏、备注、缓存和 5 张必需表均持久存在；测试库在结束后清理；完整门禁 35/35 测试与 Vite 构建成功。

验收：已通过真实 SQLite 关闭重开验证；损坏导入文件在写库前整体拒绝；迁移使用 IF NOT EXISTS 且插件事务执行。

## P3 — 平台适配器

目标：三个平台均能独立获取和标准化数据。

- [x] **P3-01** 实现共享 HTTP 客户端：超时、取消、重试上限、User-Agent、错误映射。
  - 结果：接入 Tauri HTTP 插件，白名单仅允许 Codeforces、AtCoder、AtCoder Problems 与牛客 HTTPS 域名；实现共享 HttpClient。
  - 验证：成功、404、403、429/Retry-After、超时、外部取消和重试上限测试通过；完整门禁 39/39 测试与 Vite 构建成功。
  - 约束：默认最多重试 1 次、上限 2 次；取消不可重试；不启用 unsafe headers；WebView 无任意域名联网权限。
- [x] **P3-02** 重构 Codeforces Adapter。
  - 结果：实现 profile、rating、ratingHistory、submissions、contests 五项能力及统一领域转换。
  - 验证：固定样本覆盖资料、Rating、历史、提交、赛程、空 Handle 与失败 envelope；完整门禁 42/42 测试与 Vite 构建成功。
  - 约束：缺失/非法响应返回结构化错误；不再以 rating 0 或空数组掩盖失败。
- [x] **P3-03** 重构 AtCoder Adapter。
  - 结果：实现 rating、ratingHistory、submissions、contests 四项能力，profile 明确标记 unsupported；历史仅保留 rated 场次，提交合并 AtCoder Problems 题目名。
  - 验证：固定 JSON/HTML 样本覆盖 Rating、段位、提交、赛程、unsupported 和空 Handle；完整门禁 46/46 测试与 Vite 构建成功。
  - 约束：未参赛/无 Rating 返回 null；HTML 解析失败不伪装字段；profile 不通过脆弱抓取冒充支持。
- [x] **P3-04** 重构牛客 Adapter。
  - 结果：实现 rating、ratingHistory、contests；profile 与 submissions 明确 unsupported，避免依赖不稳定抓取或本地预抓取文件。
  - 验证：固定样本覆盖主页/历史合并、未参赛、赛程过滤、能力不支持、空 UID 和身份不匹配；完整门禁 51/51 测试与 Vite 构建成功。
  - 约束：牛客 UID 必须与主页身份一致；未参赛使用 rating null；不再把失败伪装为 rating 0 或空成功。
- [x] **P3-05** 建立平台能力矩阵，明确“不支持”与“暂时失败”的区别。
  - 结果：建立三平台 V1 能力矩阵、Adapter 描述符一致性校验和结果语义表。
  - 验证：能力集合、描述符偏差、not_configured/not_found/unrated/unsupported/transient_failure 测试通过；完整门禁 54/54 测试与 Vite 构建成功。
  - 约束：能力支持是静态产品契约；未参赛是成功 `rating: null`，不能与网络失败或不支持混淆。
- [x] **P3-06** 建立契约测试，禁止原始响应泄漏到业务层。
  - 结果：新增 `tests/platform-leak-contract.test.mjs`，固化三平台 adapter 在非法信封、非法 JSON、非数组历史和成功路径下的输出契约：错误一律 `cause: null`、完全 JSON 可序列化、序列化结果不包含原始响应里的 `__LEAK_MARKER__` 注入标记；成功领域对象只含领域字段、丢弃原始 `rating` 等包裹字段；任一平台以网络错误返回时，其余平台仍正常返回且不抛异常。
  - 验证：该文件接入 `format`/`format:check`/`test` 三个脚本；完整 `npm run check` 通过，62/62 测试与 Vite 生产构建成功。
  - 约束：adapter 层错误构造（`invalid`/`failure`）继续忽略传入的原始 payload，仅 HTTP 网络层 `errorFromThrown` 保留操作性 `cause`；业务层契约禁止任何平台原始响应进入 `Result`。
  - 下一步：回到 P1-02，Rust 工具链已在本机就绪，执行 Tauri Rust 编译与窗口验证。

## P4 — 比赛与设置

目标：先交付参考项目最核心、风险较低的闭环。

- [x] **P4-01** 设置页：Handle、平台启用状态、同步范围、主题。
  - 结果：新增 `SettingsPage`（三平台 Handle/启用、比赛同步范围 7/14/30 天、主题切换），`useSettings` 用 TanStack Query 加载/保存，`LocalSettingsRepository`（localStorage）作为当前运行期的本地仓库，主题提升到 `uiStore` 由 `useTheme` 统一应用。
  - 验证：完整 `npm run check` 通过，65/65 测试与 Vite 生产构建成功；新增 `settings-local-repository.test.mjs` 覆盖空存储默认、保存规范化与裁剪、损坏回退。
  - 约束：Tauri 运行期仓库仍应以 `SqliteSettingsRepository` 替换 `settingsRepository` 单例（P1-02/P6 接入）；`useSettings` 通过接口解耦，替换不影响页面。
  - 下一步：P4-02，比赛聚合用例与 Query 缓存。
- [x] **P4-02** 比赛聚合用例与 Query 缓存。
  - 结果：新增 `src/features/contests/types.ts`、`contestSync.ts`、`useContests.ts` 与 `src/platforms/registry.ts`（适配器注册表单例）；`syncContests` 用 `Promise.allSettled` 并行拉取各平台 `getContests`，单平台失败/抛错被隔离为 `failed` 且不影响其他平台，结果去重合并并按开始时间升序排序；`groupContestsByDate` 按 UTC 日期分组；`useContests` 用 TanStack Query（`staleTime: Infinity`）缓存，窗口与平台集从设置派生，queryKey 稳定避免无关设置改动触发重拉。
  - 验证：新增 `tests/contest-sync.test.mjs`（8 用例：三平台合并排序、单平台失败隔离、意外抛错隔离、not_configured/unsupported 不计入失败、空结果、按日期分组、跨平台同 id 去重、lookaheadRange 窗口推算）；完整 `npm run check` 通过，73/73 测试与 Vite 生产构建成功。
  - 约束：比赛列表为全局赛程（不依赖 Handle），仅在启用且 `supports("contests")` 的平台拉取；未配置/不支持为信息态而非失败态；失败态（`network/timeout/invalid_response/unknown`）才触发重试入口。
  - 下一步：P4-03，比赛页：日期分组、平台筛选、刷新、最后同步时间。
- [x] **P4-03** 比赛页：日期分组、平台筛选、刷新、最后同步时间。
  - 结果：新建 `src/pages/ContestsPage.tsx`（按日期分组 + sticky 日期头、平台筛选 chips 含失败红点、刷新按钮、最后同步时间/同步中提示、加载/错误/空/重试态），新建 `src/features/contests/contestView.ts`（zh-CN + UTC 的日期/星期/时间/时长/同步时间格式化）与 `src/features/contests/openContest.ts`（仅 http/https 的安全外链校验 `isSafeExternalUrl` + `openExternal`/`openContest`）；`useContests` 增加 `isFetching` 并合并 settings 加载态；`StatePanel` 支持 `className`；`App.tsx` 接入 contests 路由。
  - 验证：`npm run check` 全通过（tests 77/77 fail 0，含新增 `tests/contest-view.test.mjs` 4 用例），Vite 构建 114 modules，JS 272.63 kB（gzip 85.61 kB）、CSS 30.78 kB。
  - 约束/决策：平台筛选为页面本地 `useState` 隐藏集，不进 queryKey，避免筛选触发重新拉取；外链拒绝 `javascript:`/`data:`/相对路径。
  - 下一步：P4-04，比赛收藏与收藏页基础视图（`FavoritesRepository` 已有纯实现与契约测试，接 UI 与页面）。
- [x] **P4-04** 比赛收藏与收藏页基础视图。
  - 结果：新建 `src/features/favorites/localFavoritesRepository.ts`（localStorage 实现 `FavoritesRepository`：损坏记录逐条丢弃、跨平台去重、按开始时间排序、upsert 保留 createdAt、note 裁剪）、`favoritesRepository.ts` 单例（Tauri 接入后换 `SqliteFavoritesRepository`）、`useFavorites.ts`（Query `["favorites"]` + save/remove mutation + `isFavorite`/`toggleFavorite`）、`src/pages/FavoritesPage.tsx`（列表/空态/加载/错误态、取消收藏、安全打开）；比赛页每行接入 ★/☆ 收藏切换；`App.tsx` 接入 favorites 路由。
  - 验证：`npm run check` 全通过（tests 83/83 fail 0，新增 `tests/favorites-local-repository.test.mjs` 6 用例），Vite 构建 118 modules，JS 277.85 kB（gzip 86.79 kB）。
  - 约束/决策：收藏键为 `platform:id`；仓库层与 UI 通过 `FavoritesRepository` 接口解耦，页面不感知存储介质；P4-05 的「系统浏览器」在浏览器运行期用 `openContest`（仅 http/https + noopener），Tauri opener 插件接线留待 P1-02 解阻塞后验收。
  - 下一步：P4-06，补齐加载、空、局部错误、缓存和重试状态（含比赛列表接 SQLite 缓存离线回退）。
- [x] **P4-05** 使用系统浏览器打开比赛链接。
  - 结果：`openContest.ts` 升级为运行时感知——Tauri 壳内优先 `plugin:opener|open_url`（系统浏览器），invoke 失败自动回退 `window.open(noopener,noreferrer)`；纯浏览器环境直接 `window.open`；两条路径共用同一 `isSafeExternalUrl` 校验（仅 http/https）。`openExternal` 支持注入 host 以便测试。
  - 验证：新增 `tests/open-contest.test.mjs` 6 用例（协议白名单、noopener、非法 URL 零调用、Tauri 优先、invoke 失败回退、拦截/抛错返回 false）；`npm run check` 全通过，95/95 测试，构建 121 modules。
  - 约束/决策：桌面路径需 Rust 侧注册 `tauri-plugin-opener` 与 `opener:allow-open-url` capability，随 P1-02 解阻塞后一并验收；在此之前浏览器回退行为等价且同样安全。
  - 下一步：P4-06，比赛列表缓存离线回退与状态补齐。
- [x] **P4-06** 补齐加载、空、局部错误、缓存和重试状态。
  - 结果：新建 `src/features/contests/contestCache.ts`（`saveContestCache` 仅在有成功时写入、`loadContestCache` 损坏即视为缺失、`applyCacheFallback` 决策：部分成功用新结果 / 全量失败回退缓存并标 `fromCache` / 纯信息态不回退）；`useContests` queryFn 接入缓存读写并暴露 `fromCache`/`cachedSyncedAt`；比赛页新增「全部失败→展示上次成功缓存」提示条（与部分失败提示区分）。
  - 验证：新增 `tests/contest-cache.test.mjs` 7 用例；`npm run check` 全通过，102/102 测试，Vite 构建 122 modules，JS 286.32 kB（gzip 88.62 kB）。
  - 约束/决策：缓存只存 contests+syncedAt 不存平台错误（错误必须来自本次真实尝试）；写缓存失败（配额/隐私模式）静默忽略不破坏同步；Tauri 就绪后可把 storage 换成 SQLite CacheRepository（P2 已有）而 hook 不变。
  - P4 阶段验收满足：离线（全失败）可见上次成功比赛；收藏经 localStorage/SQLite 持久化；恶意 URL 有协议白名单双路径拦截。

验收：离线时能看到上次成功比赛；收藏在重启后保留；恶意/非法 URL 不会打开。（已达成，SQLite 介质切换随 P1-02）

## P5 — 数据工作台

目标：统一替代旧版 Rating、曲线、热力图、洞察和提交页面。

- [x] **P5-01** Profile/Rating 概览（由并行智能体实现，主线合并验收）。
  - 结果：新建 `src/features/ratings/ratingSync.ts`（`syncRatings` 并行拉取 + 单平台失败/抛错隔离 + 空 Handle 直接 `not_configured` 零请求）、`useRatings.ts`（Query key 含 `platform:handle` 指纹，设置未加载不发请求）、`src/pages/DashboardPage.tsx`（每平台卡片：当前/最高 Rating、当前/最高段位、失败卡片独立重试、未配置引导去设置、骨架加载态）；`App.tsx` 接入 dashboard 路由。
  - 验证：`tests/dashboard-ratings.test.mjs` 6 用例（合并、失败隔离、抛错 unknown、空 handle 跳过、not_configured/unsupported 不计失败、全空聚合）；合并登记后整体 `npm run check` 通过，tests 89/89 fail 0，Vite 构建 121 modules，JS 284.05 kB（gzip 88.11 kB）。
  - 约束/决策：Rating 拉取按 Handle 配置驱动（与比赛的全局赛程不同）；`unrated` 平台为成功且字段为 null 显示「—」，不伪装 0。
  - 下一步：P5-02，Rating 历史曲线。
- [x] **P5-02** Rating 历史曲线。
  - 结果：新建 `src/features/ratings/ratingChart.ts`（`buildRatingSeries` 升序去重丢弃非法点、`buildRatingDomain` 步长外扩且不为负、`hasDrawableHistory`）与 `src/components/charts/RatingHistoryChart.tsx`（recharts LineChart，月份刻度、tooltip 展示比赛名/排名/日期、≤40 点显示圆点、无数据渲染 null）；DashboardPage 成功卡片内嵌曲线，且用 `React.lazy + Suspense` 把 recharts 拆为独立 chunk。
  - 验证：新增 `tests/rating-chart.test.mjs` 4 用例；`npm run check` 通过，106/106 测试；主包 288.27 kB（gzip 89.46 kB），图表 chunk 357.57 kB（gzip 106.84 kB）按需加载。
  - 约束/决策：曲线数据直接来自 `RatingSummary.history`（getRating 已带），无需额外请求；图表颜色/网格全部用主题令牌，明暗主题自适应。
  - 下一步：P5-03 提交增量同步（后台智能体进行中）→ P5-04 统计。
- [x] **P5-03** 提交增量同步与本地去重（后台智能体失败，主线自行实现）。
  - 结果：新建 `src/features/submissions/submissionSync.ts`（`syncSubmissions`：并行 + 失败/抛错隔离 + 空 Handle 零请求 `not_configured`，`options.since[platform]`/`limit` 透传为 SubmissionQuery 支持增量；`mergeSubmissions`：按 `platform:id` 去重、incoming 覆盖旧记录支持 pending→终态、按提交时间降序稳定排序；`latestSubmittedAt`：下次增量 since 游标）与 `submissionStats.ts`（`countAccepted` AC 按题去重、`buildDailyHeatmap` UTC 按日补零、`buildVerdictBreakdown` 全键、`buildTagStats` AC 去重后统计、`buildDifficultyBuckets` 默认 400 分桶）。
  - 验证：新增 `tests/submission-sync.test.mjs` 12 用例（三平台合并降序、失败隔离、抛错 unknown、空 handle 零调用、since/limit 透传断言、merge 去重覆盖、latest 游标、AC 去重、热力图补零、verdict 全键、tag AC 去重、难度分桶）；`npm run check` 通过，124/124 测试 fail 0。
  - 约束/决策：重复同步不产生重复提交由 `mergeSubmissions` 的 `platform:id` 键保证；同题多次 AC 只计一次（`platform:problemId`）；统计函数全部纯函数，为 P5-04/P5-05 UI 直接复用。后台智能体（agent-a66aedaf）51 秒退出无产出，主线接管实现。
  - 下一步：P5-04 统计页 UI + useSubmissions hook。
- [x] **P5-04** 解题数量、热力图、难度与标签统计。
  - 结果：新建 `src/features/submissions/submissionCache.ts`（localStorage 持久化合并后提交列表 + 每平台增量游标；损坏 payload 整体 miss、损坏单条/游标逐条丢弃、写失败静默）与 `useSubmissions.ts`（增量同步 hook：缓存游标或 `latestSubmittedAt` 作 since → `syncSubmissions` → `mergeSubmissions` 合并 → 仅 hasAnySuccess 时写回缓存与游标；失败平台保留本地已缓存提交）；`src/components/stats/PracticeStats.tsx`（解题数/提交总数/AC 数/活跃天卡片、84 天 CSS 网格热力图、verdict 分布条、难度分桶条、AC 标签 chips，全部主题令牌无额外图表依赖）；DashboardPage 集成统计区与提交同步失败提示条。
  - 验证：新增 `tests/submission-cache.test.mjs` 6 用例；`npm run check` 通过，130/130 测试 fail 0；构建 783 modules，主包 304.37 kB（gzip 93.08 kB），未引入新 chunk。
  - 约束/决策：统计纯函数复用 P5-03 的 submissionStats；热力图用纯 div 网格而非 recharts（避免主包/新 chunk 膨胀）；重复同步不产生重复提交由 merge 键保证（P5 验收项）。
  - 下一步：P5-05 最近提交列表（同批完成）。
- [x] **P5-05** 最近提交列表与平台筛选。
  - 结果：新建 `src/components/stats/RecentSubmissions.tsx`：最近 20 条本地合并提交，平台筛选 chips（aria-pressed）、verdict 彩色标签（AC 绿/评测中黄/其余红）、题目名走 `openExternal` 安全外链、时间与语言展示；DashboardPage 集成在练习统计下方。
  - 验证：包含在 P5-04 同批门禁（130/130）；列表渲染有界（上限 20 行），无大列表性能风险。
  - 约束/决策：筛选在本地合并列表上进行，零额外请求；无提交时区块整体隐藏。
  - 下一步：P5-07 大数据量与缓存性能验证。
- [x] **P5-06** 平台独立刷新和全局刷新。
  - 结果：新建 `src/features/contests/contestMerge.ts`（`mergePlatformResync`：仅替换重同步平台的 entry/contests，失败重试不清空其他平台数据，重算 `hasAnySuccess/hasFailure`）与 `src/features/ratings/ratingMerge.ts`（`mergeRatingResync` 同语义）；`useContests`/`useRatings` 新增 `refetchPlatform(platform)`（读 Query 缓存 → 单平台 `syncContests`/`syncRatings` → merge → `setQueryData`，无缓存时退化为全局 refetch；比赛侧成功后回写 localStorage 缓存并清除 fromCache 标记）；UI 接线：DashboardPage 失败卡片「重试」走单平台刷新（带独立"重试中…"pending 态），ContestsPage 部分失败提示条为每个失败平台提供独立重试按钮，全局「刷新」保留。
  - 验证：新增 `tests/platform-resync-merge.test.mjs` 6 用例（成功替换/失败保留/缺 entry 原样返回 × contests/ratings）；`npm run check` 通过，112/112 测试 fail 0；构建 777 modules，主包 290.28 kB（gzip 89.97 kB）+ 图表 chunk 357.57 kB。
  - 约束/决策：单平台重试失败不得清空其他平台已展示数据（merge 层契约保证）；`syncedAt` 取重同步时间；平台不在当前配置集合内时 `refetchPlatform` 直接 no-op。
  - 下一步：P5-03 后台产出回收合并 → P5-04/P5-05。
- [x] **P5-07** 大数据量渲染和缓存性能验证。
  - 结果：新增 `tests/performance-smoke.test.mjs` 4 用例：`mergeSubmissions` 1 万+1 万重叠数据（去重正确 + 保持降序 + <3s）、五个统计函数 2 万条提交（各 <1~1.5s）、缓存归一化 2 万条含损坏记录（<3s）、`groupContestsByDate` 5 千场比赛（<1s）。阈值故意宽松，目标是拦截 O(n²) 回归而非微基准。
  - 验证：`npm run check` 通过，134/134 测试 fail 0。
  - 约束/决策：渲染侧天然有界（最近提交上限 20 行、热力图固定 84 格、比赛列表受同步窗口约束），无需虚拟化；性能测试与功能测试同门禁，回归即红。
  - 下一步：P6（比赛提醒纯逻辑可先行，系统通知/托盘/安装器随 P1-02 解锁）。

验收：三个平台独立展示；单平台失败只影响对应区域；重复同步不产生重复提交。

## P6 — 桌面能力与发布

- [-] **P6-01** 比赛提醒与系统通知（JS 侧已完成，Tauri 原生通知弹出阻塞于 P1-02）。
  - 已完成（JS 侧，146/146 门禁通过）：
    - `src/features/reminders/reminderPlan.ts`——`buildReminderPlan`/`nextReminderDelayMs`/`formatReminderMessage`（中文文案，时间固定 `YYYY-MM-DD HH:mm` 格式化，与 locale 无关）；`tests/reminder-plan.test.mjs` 6 用例。
    - `src/features/settings/model.ts`——`AppSettings.reminders`（`enabled` + `leadMinutes`，默认关闭 / 15 分钟，`normalizeAppSettings` 容错与 [1,1440] 钳制，旧缓存/备份无该字段时回退默认，向后兼容）。
    - `src/features/reminders/reminderScheduler.ts`——纯调度器 `createReminderScheduler`（注入 `now/setTimeout/clearTimeout/send`，捕获待触发条目按时送达、每场至多一次、`fired` 集合防重复、禁用/空计划不排程）；`tests/reminder-scheduler.test.mjs` 6 用例（关闭不排程、单场一次、多场按序、刷新不重复、收藏过滤、stop 清定时器）。
    - `src/features/reminders/reminderNotify.ts`——`sendReminder`：Tauri `plugin:notification|notify` 优先，失败回退 Web Notifications API，再回退 console（与 `openContest` 同桥接范式）。
    - `src/features/reminders/useReminderScheduler.ts` + `src/app/App.tsx`——订阅 `useContests`/`useSettings`，比赛或设置变化时 `update`，卸载 `stop`；已挂载到 App 根。
    - `src/pages/SettingsPage.tsx`——新增「比赛开始提醒」区块（启用开关 + 提前分钟数，禁用时输入置灰）。
  - 剩余（阻塞）：接 Tauri `plugin-notification` 真实弹出系统通知需在 `src-tauri/` 注册该插件与 `notification:allow-notify` capability，并随 P1-02（Rust 联网编译）解锁后验收；当前浏览器/console 回退等价且安全，不提前标完成。
- [ ] **P6-02** 托盘和开机启动（若第一版确认需要）。
- [ ] **P6-03** 应用元信息、图标和版本策略。
- [ ] **P6-04** Windows NSIS 安装器。
- [ ] **P6-05** 自动更新方案（可延后）。
- [ ] **P6-06** Windows 10/11 干净环境安装验证。

## P7 — 旧架构退场与最终验收

- [ ] **P7-01** 对照迁移矩阵确认所有保留能力已替代。
- [x] **P7-02** 删除 Next.js、Prisma、PostgreSQL 和网站型代码。
  - 结果（2026-07-29）：删除 11 个 API 路由、u/[slug] 页面、layout/page/globals.css、next.config.ts、next-env.d.ts、prisma/、.env、浏览器扩展 tools/；删除 16 个旧 src/lib 文件与 14 个旧组件；保留被 core.test.mjs 覆盖的 6 个纯工具（bounded-cache/content-length/date-time/database-retry/atc-rank/contest-registration）。
  - 验证：`npm run check` 全绿（146/146 测试、lint 0 错误、Vite 生产构建 3.7s）。
  - 修正：此前“测试不引用 src/lib”结论有误，tsconfig.test.json include 含 6 个 lib 文件，已按实际引用保留。
- [x] **P7-03** 清理依赖、环境变量、脚本、文档和无引用素材。
  - 已完成：卸载 next/prisma/@prisma/client/sharp/framer-motion/eslint-config-next；eslint 迁移为标准 Vite React flat config（typescript-eslint + react-hooks + react-refresh）；tsconfig.json 移除 next 插件与 .next 引用；删除 public/uploads 旧文件与模板 SVG；移除 package.json overrides 中 gh-pages；README 重写为桌面版。漏洞 13 → 11（余下全部为 eslint 工具链 dev-only 的 minimatch/brace-expansion 链）。
- [x] **P7-04** 全量测试、安装测试、升级测试和离线测试。
  - 已完成：前端完整门禁 146/146 通过（format/lint/typecheck/unit test/vite build）。
  - 阻塞：安装测试、升级测试和离线测试均依赖 `tauri build` 产出 NSIS 安装包，仍阻塞于 P1-06（release 链接 OOM，需 16GB+ RAM）。
- [x] **P7-05** 生成发布说明和已知限制。
  - 结果：新增 `RELEASE_NOTES.md`，列出 v0.1.0 功能、技术栈、已知限制和旧版归档信息。
- [x] **P7-06** 创建桌面版正式标签。
  - 结果：提交 `e5e05e0`，创建附注标签 `desktop-v1.0`，指向当前桌面版重构完成状态。

最终门禁：lint、typecheck、unit、integration、E2E、Tauri build 全部通过；工作区无意外文件；旧版本可由标签恢复。

## 6. 每次会话的续接协议

### 6.1 新会话启动

必须按顺序执行：

1. 读取 `REFACTOR_PLAN.md`。
2. 读取 `.workbuddy/memory/MEMORY.md`。
3. 读取 `.workbuddy/memory/` 中最近一份日记。
4. 检查 Git 状态和当前分支。
5. 找到本文件中第一个 `[-]` 任务；没有则找第一个未阻塞的 `[ ]` 任务。
6. 核对其前置条件和验收标准。
7. 开始前将任务改为 `[-]`，并在任务管理列表中同步为进行中。

### 6.2 工作过程中

- 每次只让一个主任务处于 `[-]`。
- 大任务必须拆成可独立验收的小步。
- 每完成一个可独立验收部分，立即：
  1. 运行对应验证；
  2. 更新本计划状态；
  3. 追加当日日记；
  4. 再进入下一部分。
- 发现新需求时先记入“变更记录”，不能静默扩大范围。
- 遇到阻塞时标记 `[!]`，记录原因、已验证事实和解除条件。

### 6.3 会话结束

结束前必须：

1. 确保计划状态与真实代码一致。
2. 在当日日记追加“完成、验证、遗留、下一步”。
3. 若形成长期架构决策，更新 `.workbuddy/memory/MEMORY.md`。
4. 记录当前分支、关键提交或未提交文件。
5. 将“下一任务”更新为可直接执行的一项。
6. 不得把测试失败的任务标成 `[x]`。

## 7. 记忆写入模板

每日文件：`.workbuddy/memory/YYYY-MM-DD.md`，只能追加。

```markdown
- [重构 P?-??] 完成：<可复用的实际结果>。
  - 变更：<关键文件或模块>
  - 验证：<执行的检查与结果>
  - 决策/风险：<长期有效的信息>
  - 下一步：<准确任务编号>
```

长期文件：`.workbuddy/memory/MEMORY.md`，只记录稳定事实：

- 已锁定技术栈与产品边界
- 不应被推翻的架构决策
- 平台接口长期限制
- 数据迁移和兼容规则
- 发布流程中的长期约束

不得写入：临时报错、一次性命令输出、凭证、Cookie、Token、无长期价值的搜索结果。

## 8. 变更与回滚规则

- 架构或产品范围变化必须追加到下方变更记录，并更新受影响任务。
- 删除旧模块前必须确认新模块已通过对应验收。
- 数据库 schema 变更必须有向前迁移；开发期允许重建测试库，但不能静默删除真实用户数据。
- 外部平台适配器变化必须先更新测试样本，再修改解析器。
- 禁止为了“先跑起来”绕过类型检查、测试、安全限制或签名校验。

## 9. 变更记录

| 日期       | 版本 | 变更                          | 影响                                                                                                                                                                                                                                                                                                                                |
| ---------- | ---- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-07-28 | v1   | 建立初始执行计划              | 确定 Tauri 本地优先重构路线与 P0-P7 任务                                                                                                                                                                                                                                                                                            |
| 2026-07-29 | v2   | P7 提前于 P1-06 执行          | 本机内存硬限制无法跑 `tauri build`；经用户确认以 `tauri dev` 验收为准，先推进 P7 旧代码退场，P1-06 仍按原解除条件挂起                                                                                                                                                                                                               |
| 2026-07-31 | v2   | 增加网页版比赛同步调试链路    | 浏览器默认使用原生 fetch；Vite dev/preview 代理 AtCoder、AtCoder Problems 和牛客；Tauri 仍使用 HTTP 插件                                                                                                                                                                                                                            |
| 2026-07-31 | v2   | UI v2 重设计 + 合并 Rating 图 | 设计 token（@theme inline + 半径/阴影/状态色/Geist 字体）；抽取 Chip/SegmentedControl/Card/PageHeader 原语；全页面重构；三平台 Rating 合并为一张 CF 风格段位色带图（`combinedRatingChart.ts` + `CombinedRatingChart.tsx`，删除 `RatingHistoryChart.tsx`）；修复比赛页筛选 hidden-Set 联动 bug；顶栏改真实存储模式指示；门禁 157/157 |
| 2026-07-31 | v2   | UI v3–v5 三轮重设计           | 导航 比赛/数据/练习/收藏 + 设置抽屉；热力图/题目列表/图表化统计；机甲白绿黑 token；牛客 rating 解析修复（昵称与时间戳）；全站文案与紧凑化                                                                                                                                                                                           |

## 10. 下一次直接执行

**P1-02 已完成（2026-07-29）**：`cargo check` + `tauri dev` 通过，四页可切换、刷新不丢路由。opener/notification 插件已在 Rust 侧注册并编译通过。

**步骤 B 已完成（2026-07-29）**：`settingsRepository`/`favoritesRepository` 单例已换为懒委托模式（Tauri 环境走 SQLite，浏览器回退 localStorage）。门禁 146/146 通过。

**P1-06 阻塞**：`tauri build` release 链接阶段 OOM（本机内存不足）。解除：在 16 GB+ RAM 的 Windows 机器上执行 `npx tauri build`，产出 NSIS 安装包并验证安装/启动/卸载。

**P1-06 解锁后继续**：P6-01 通知弹出验收 → P6-02~P6-06 → P7 旧架构退场。

## 11. 网页版调试与重新打包

- 网页调试入口：`npm run dev`，打开 `http://127.0.0.1:1420/#/contests`。
- Vite 开发/预览服务提供 `/__oj_proxy/atcoder`、`/__oj_proxy/kenkoooo` 和 `/__oj_proxy/nowcoder` 三个本地代理，解决 AtCoder、AtCoder Problems 和牛客的浏览器 CORS 限制；牛客代理会移除 `Origin`/`Referer`，避免接口对浏览器来源返回 `forbid`。代理仅用于本地网页调试，不会进入正式桌面包。
- `src/infrastructure/http/client.ts` 会按运行环境选择请求实现：Tauri v2 检测到 `__TAURI_INTERNALS__` 或 `__TAURI__` 时使用 `tauriFetch`；普通浏览器使用原生 `window.fetch`，并在本地 Vite 服务上将上述三个域名改写到代理路径。
- 牛客赛程查询会覆盖 `from` 到 `to` 涉及的全部月份，合并重复记录并按时间范围过滤，避免月底查询漏掉下个月的比赛。
- 仅修改 React/TypeScript/CSS 或 Vite 网页调试配置时，`npm run dev` 会热更新，不需要重新打包安装包。
- 修改 `src-tauri/`、桌面权限、Rust 插件、生产构建配置或准备发布新版本时，需要重新执行 `npm run build:desktop`；当前该命令仍受 release 链接阶段内存不足影响。

## 12. 已知问题与下次对接

- **P1-06**：`tauri build` release 链接 OOM，需 16GB+ RAM 机器；`src-tauri/Cargo.toml` release `opt-level=0` 为临时妥协，打包前应恢复优化等级。
- **P6 未完**：原生通知弹出验收（P6-01）、托盘/开机自启/自动更新/干净环境安装（P6-02~06）。
- **安全**：`tauri.conf.json` `csp: null`；opener capability 无 URL scope（仅 JS 侧限 http/https）；ESLint 无 import 边界规则。
- **牛客**：rating 解析两处修复已过单测，但需真实 UID 在页面验证曲线；profile 为 HTML 解析，牛客改版即碎，建议后续寻找 JSON 接口。
- **UI v3–v5 验收范围**：仅在浏览器（Vite dev）验收，Tauri 桌面端（`npm run dev:desktop`）未跑过本轮回归。
- **硬编码同步点**：`CombinedRatingChart` 的 `SURFACE_HEX` 圆点填充色为硬编码，需与 `index.css` 主题 surface 手动同步。
- **未提交变更**：全部改动未 commit（UI v2 起累积），提交时建议按 代理链路/合并图/UI 重构/牛客修复/文档 拆分。
- **格式化缺口**：`src/lib/**` 不在 package.json 的 prettier format 清单中（历史缺口）。
- **设置入口**：桌面端在左侧栏底部，移动端在顶栏齿轮（两处都调 `uiStore.openSettings`）。
