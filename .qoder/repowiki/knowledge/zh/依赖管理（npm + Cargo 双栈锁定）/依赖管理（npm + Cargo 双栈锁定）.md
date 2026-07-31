---
kind: dependency_management
name: 依赖管理（npm + Cargo 双栈锁定）
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - package-lock.json
    - src-tauri/Cargo.toml
    - src-tauri/Cargo.lock
    - src-tauri/tauri.conf.json
---

本项目采用 **Node.js (npm) + Rust (Cargo)** 双栈依赖管理，分别通过 `package.json`/`package-lock.json` 与 `Cargo.toml`/`Cargo.lock` 声明和锁定第三方库版本，并在 Tauri v2 中将两者统一为桌面应用构建流程。

### 1. Node.js 前端依赖
- **声明文件**：根目录 `package.json`，按 `dependencies`（运行时）与 `devDependencies`（开发时）分类。
- **锁定策略**：使用 `package-lock.json` 精确锁定所有依赖树版本，未使用 pnpm/yarn/bun 等替代包管理器。
- **版本范围**：生产依赖普遍使用 `^` 语义化版本（如 `@prisma/client: ^5.22.0`、`react: 19.2.4` 固定主版本），部分关键依赖（next、eslint-config-next）保持与主包一致的主版本号。
- **安全修复**：通过 `overrides` 字段强制覆盖子依赖中的漏洞版本（`brace-expansion`、`gh-pages`、`postcss`），属于 npm 内置的补丁手段。
- **私有仓库**：未发现 `.npmrc`、`NPM_CONFIG_REGISTRY` 或私有源配置，默认使用 `registry.npmjs.org`。

### 2. Rust/Tauri 后端依赖
- **声明文件**：`src-tauri/Cargo.toml`，声明 `tauri`、`tauri-plugin-*`、`serde`、`serde_json` 等核心 crate。
- **锁定策略**：`src-tauri/Cargo.lock` 由 Cargo 自动生成并纳入版本控制，确保跨平台构建可重现。
- **Rust 版本约束**：`rust-version = "1.77.2"` 明确最低兼容版本。
- **源码发布源**：全部来自 `registry+https://github.com/rust-lang/crates.io-index`，未发现私有 crates.io 镜像或 `CARGO_REGISTRY` 配置。

### 3. Tauri 集成与构建脚本
- `src-tauri/tauri.conf.json` 通过 `beforeDevCommand: "npm run dev"` 和 `beforeBuildCommand: "npm run build:web"` 将 Node 前端构建嵌入 Tauri 生命周期。
- 根 `package.json` 的 `scripts` 提供统一入口：`dev:desktop`、`build:desktop`、`check:rust`（调用 `cargo fmt` 与 `cargo check`）、`test:e2e`（Playwright）等。
- 构建产物输出到 `../dist`，由 Tauri bundle 打包为 NSIS 安装包。

### 4. 约定与约束
- **无 vendoring**：未使用 `node_modules` 外置或 `vendor/` 目录，依赖安装于 `node_modules`。
- **无 monorepo 工具**：未使用 lerna/pnpm workspace/turborepo，单仓库内前后端共享同一份 `package.json`。
- **测试依赖独立**：Playwright、Prettier、ESLint、TypeScript 等均置于 `devDependencies`，不进入生产包。
- **Prisma 客户端与 CLI 分离**：`@prisma/client` 为运行时依赖，`prisma` CLI 为开发依赖，符合最佳实践。