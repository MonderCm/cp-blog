# AGENTS.md

OJ Helper——React 19 + Vite 7 + Tailwind 4（CSS-first）单用户本地优先纯 Web 应用，聚合 Codeforces / AtCoder / 牛客。**不含 Next.js，不含 Tauri 桌面端**（旧 Web 版归档在 `web-v1-archive` 标签）。历史重构计划（已归档）见 `REFACTOR_PLAN.md`。

## 硬性约定

- **门禁**：`npm run check:p0`（format / lint / typecheck / 单测）全绿才能算完成；`npm run check` 额外含 vite build。
- **脚本清单是枚举式的**：`package.json` 的 `format` / `format:check` / `test` 逐个列出文件与 glob——新增源码或测试文件必须同步登记，否则静默漏检；新的纯逻辑模块还要加进 `tsconfig.test.json` 的 include（测试经 `.test-dist` CommonJS 引用）。
- **分层**：domain（纯类型）← platforms（fetch + 归一化）← features（用例编排）← pages/components。平台原始响应不得直接进 UI；单平台失败用 `Promise.allSettled` 隔离，不阻断其他平台。
- **纯 Web 运行时**：存储用 localStorage、网络用原生 fetch（本地 dev/preview 经 Vite `/__oj_proxy/*` 代理解三方 CORS，仅端口 1420/1421 生效）、通知用 Web Notification API、外链用 window.open；不得引入 Tauri/Node 专属 API，任何代码不得依赖非浏览器环境。
- **样式用 token**：`src/styles/index.css` 的 `@theme inline` 已把主题变量映射为 utility（`bg-surface` / `text-secondary` / `rounded-xl` / `shadow-xs` / `text-danger` 等），不要写死色值或使用原生 Tailwind 调色板颜色。
- **本地开发**：`npm run dev` → http://127.0.0.1:1420 是主要开发验收方式；Vite 代理 `/__oj_proxy/*` 解三方 CORS，仅本地 dev/preview 生效。
- **Git**：commit 可以，`git push` 必须等用户明确要求。
