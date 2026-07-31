---
kind: build_system
name: 构建系统：Vite + Next.js + Tauri v2 多端构建管线
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - vite.config.ts
    - src-tauri/Cargo.toml
    - src-tauri/tauri.conf.json
    - src-tauri/build.rs
    - next.config.ts
---

本项目采用 Vite（Web 前端）+ Next.js（API/SSR）+ Tauri v2（Rust 桌面主进程）的混合构建体系，通过 npm scripts 统一编排，实现 Web、桌面双端产物输出。

**1. 使用的系统与工具**
- Web 构建：Vite 7 + TypeScript（tsconfig.app.json/tsconfig.node.json），React 19 + Tailwind CSS v4，通过 `vite build` 生成静态资源到 `dist/`。
- Next.js 配置：next.config.ts 提供安全响应头、代理大小限制与包优化（recharts、framer-motion）。
- 桌面应用：Tauri v2（Cargo.toml 中 rust-version=1.77.2），Rust crate 名称 `oj-helper`，通过 `tauri build` 打包为 NSIS 安装包（Windows 目标）。
- 测试：Node.js 内置 test 模块 + Playwright，通过 `node --test` 执行 `.mjs` 测试文件。
- 代码质量：Prettier（格式化）、ESLint 9（lint）、TypeScript（类型检查）。

**2. 关键文件与脚本**
- `package.json`：定义所有构建/开发/测试脚本，包括 `dev`、`build:web`、`build:desktop`、`check:p0`、`test`、`test:e2e` 等。
- `vite.config.ts`：配置 React/Tailwind 插件、`@` 别名指向 `src/`、开发服务器端口 1420、预览端口 1421、忽略 `src-tauri/**` 监听。
- `src-tauri/Cargo.toml`：声明 Tauri 依赖（http/sql/opener/notification 插件）、crate 类型为 staticlib/cdylib/rlib。
- `src-tauri/tauri.conf.json`：指定 productName、version、identifier、beforeBuildCommand=`npm run build:web`、frontendDist=`../dist`、NSIS 打包目标。
- `src-tauri/build.rs`：调用 `tauri_build::build()` 生成 schema。
- `next.config.ts`：安全响应头、allowedDevOrigins、transpilePackages、experimental 优化。

**3. 架构与约定**
- 前后端共享 `src/` 目录：Vite 和 Tauri 共用同一份前端源码，Tauri 通过 `beforeBuildCommand` 先执行 `npm run build:web` 生成 `dist/`，再将其嵌入 Rust 二进制。
- 开发流程：`npm run dev` 启动 Vite 开发服务器（1420 端口），`npm run dev:desktop` 通过 `tauri dev` 启动桌面应用并连接该端口。
- 构建流水线：`build:web` 先 `tsc -b` 类型检查，再 `vite build`；`build:desktop` 直接调用 `tauri build`，由 Tauri 内部触发 Web 构建。
- 测试流水线：`test` 先编译测试 TS（`tsconfig.test.json`），再以 `node --test` 并行执行所有 `.mjs` 测试文件。
- 质量门禁：`check:p0` 顺序执行 format:check → lint → typecheck → test；`check` 在此基础上追加 build。

**4. 约定与约束**
- 版本管理：package.json 与 src-tauri/Cargo.toml 均硬编码 version 0.1.0，需同步更新。
- 端口固定：Vite 开发服务器严格使用 1420 端口（strictPort: true），预览 1421，Tauri 配置 devUrl 指向 http://127.0.0.1:1420。
- 数据库预加载：Tauri SQL 插件在启动时预加载 `sqlite:oj-helper.db`（tauri.conf.json plugins.sql.preload）。
- 能力声明：Tauri 应用通过 capabilities/main.json 声明权限，security.capabilities 指向 "main-capability"。
- 忽略规则：Vite watch 忽略 `src-tauri/**`，避免 Rust 代码变更触发前端重建。
- 安全头部：Next.js 对所有路由强制设置 X-Content-Type-Options、Referrer-Policy、X-Frame-Options、Permissions-Policy 等响应头。
- 包覆盖：package.json overrides 强制 brace-expansion^2.0.2、gh-pages^6.3.0、postcss^8.5.18 以修复已知漏洞。