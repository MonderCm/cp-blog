---
kind: error_handling
name: 错误处理体系：Result 模式与分层容错
category: error_handling
scope:
    - '**'
source_files:
    - src/domain/result.ts
    - src/infrastructure/http/client.ts
    - src/lib/database-retry.ts
    - src/app/ErrorBoundary.tsx
    - src/app/providers.tsx
    - src/lib/request-security.ts
    - src/app/queryClient.ts
    - src-tauri/src/lib.rs
---

本仓库采用**显式 Result 类型 + 平台错误模型 + 重试/超时/边界隔离**的分层错误处理策略，覆盖前端 React、Next.js API、Tauri/Rust 主进程三个层面。

### 1. 核心错误模型（domain/result.ts）
- 定义 `PlatformError` 结构体，包含 `code`（`not_configured | not_found | unsupported | timeout | network | rate_limited | unauthorized | invalid_response | cancelled | unknown`）、`platform`、`operation`、`message`、`retryable`、`status`、`retryAfterSeconds`、`cause` 等字段，统一描述跨平台调用失败。
- 通过 `Result<T> = { ok: true; value: T } | { ok: false; error: PlatformError }` 以及 `ok()` / `err()` 工厂函数，在业务层避免使用异常流控制，所有可能失败的异步操作返回 `Result`。
- `SyncResult<T>` 进一步区分成功/失败并附带缓存信息，用于数据同步场景。

### 2. HTTP 客户端容错（infrastructure/http/client.ts）
- `HttpClient.request` 基于 `@tauri-apps/plugin-http` 实现，内置**指数退避重试**（默认最多 2 次），对 408/429/500/502/503/504 等状态码自动识别可重试，并解析 `Retry-After` 头。
- 将网络异常、超时、取消等统一转换为 `PlatformError`，并通过 `Result<Response>` 返回，调用方无需 try/catch。
- 支持外部注入 `delay` 和 `fetchImpl`，便于测试与替换。

### 3. 数据库重试（lib/database-retry.ts）
- `isTransientDatabaseError` 根据 Prisma 错误码（P1001/P1002/P1011/P1017/P2024/CP_DEV_DB_TIMEOUT）或消息片段判断是否为瞬态错误。
- `withTransientDatabaseRetry` 提供带指数退避的通用重试包装器，仅对瞬态错误重试，非瞬态直接抛出。

### 4. React 前端错误边界（app/ErrorBoundary.tsx + app/providers.tsx）
- 自定义 `ErrorBoundary` 组件捕获子树渲染异常，记录 `componentStack`，并提供“重试界面”和“重新加载应用”两个恢复按钮。
- 在 `AppProviders` 中作为最外层 Provider 包裹整个应用，确保任何未捕获的 React 错误不会导致白屏。
- React Query 配置关闭自动重试（`retry: false`），由上层业务逻辑决定重试策略，避免重复重试。

### 5. Next.js API 安全校验（lib/request-security.ts）
- `rejectInvalidContentLength` 拒绝非法 Content-Length 请求，返回结构化 JSON 错误响应。
- `rejectCrossOriginMutation` 校验 Origin 与 Host 一致性，防止跨站写攻击，返回 403 及中文错误消息。

### 6. Tauri/Rust 主进程（src-tauri/src/lib.rs）
- 主进程启动时通过 `.expect("error while running OJ Helper")` 暴露运行时错误，插件初始化失败会直接终止进程，符合桌面应用“快速失败”原则。
- 数据库迁移通过 `tauri_plugin_sql::Migration` 声明式注册，迁移失败由插件内部处理。

### 架构约定
- **业务层禁止 throw/catch 控制流程**，一律返回 `Result`；仅在基础设施层（HTTP、DB）内部捕获并转换错误。
- **错误必须携带 `code` 与 `retryable`**，调用方可据此决定是否重试或降级到缓存。
- **UI 层不感知具体错误码**，仅通过 `ErrorBoundary` 兜底，用户可见文案为中文友好提示。
- **Tauri 主进程不吞异常**，启动期错误直接 panic，保证问题尽早暴露。