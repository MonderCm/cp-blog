# NowCoder 适配器

<cite>
**本文引用的文件**   
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [tests/fixtures/platforms/nowcoder/profile.ok.html](file://tests/fixtures/platforms/nowcoder/profile.ok.html)
- [tests/fixtures/platforms/nowcoder/submissions.ok.json](file://tests/fixtures/platforms/nowcoder/submissions.ok.json)
- [tests/fixtures/platforms/nowcoder/rating-history.ok.json](file://tests/fixtures/platforms/nowcoder/rating-history.ok.json)
- [tests/fixtures/platforms/nowcoder/contests.ok.json](file://tests/fixtures/platforms/nowcoder/contests.ok.json)
- [tests/nowcoder-adapter.test.mjs](file://tests/nowcoder-adapter.test.mjs)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本技术文档聚焦于 NowCoder 平台适配器的实现与集成，覆盖用户信息获取、竞赛日历同步、提交记录处理与排名数据更新等关键能力。文档从系统架构、组件职责、数据流与错误恢复机制入手，详细说明 API 调用模式、数据格式转换、会话管理与 Cookie 处理、认证流程，以及性能监控与日志记录的最佳实践。读者可据此快速理解并扩展 NowCoder 适配器的功能。

## 项目结构
NowCoder 适配器位于平台适配层，通过统一的平台契约对外暴露能力，并由基础设施 HTTP 客户端完成网络请求。相关代码分布在以下模块：
- 平台适配器：src/platforms/nowcoder/adapter.ts
- NowCoder API 封装：src/lib/nc-api.ts
- 平台契约与注册表：src/platforms/contracts.ts、src/platforms/registry.ts
- 领域模型：src/domain/platform.ts
- 特性层（提交与竞赛同步）：src/features/submissions/submissionSync.ts、src/features/contests/contestSync.ts
- API 路由（入口）：src/app/api/submissions/route.ts、src/app/api/contests/route.ts、src/app/api/user/route.ts、src/app/api/cron/refresh/route.ts
- HTTP 客户端：src/infrastructure/http/client.ts
- 测试夹具与用例：tests/fixtures/platforms/nowcoder/*、tests/nowcoder-adapter.test.mjs

```mermaid
graph TB
subgraph "API 路由"
A["/api/submissions"]
B["/api/contests"]
C["/api/user"]
D["/api/cron/refresh"]
end
subgraph "特性层"
E["提交同步 submissionSync"]
F["竞赛同步 contestSync"]
end
subgraph "平台适配层"
G["NowCoder 适配器 adapter"]
H["NowCoder API 封装 nc-api"]
end
subgraph "基础设施"
I["HTTP 客户端 http client"]
end
A --> E --> G --> H --> I
B --> F --> G --> H --> I
C --> G --> H --> I
D --> F --> G --> H --> I
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

章节来源
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

## 核心组件
- NowCoder 适配器：实现平台契约，负责将 NowCoder 的原始响应转换为统一领域模型，协调用户信息、竞赛、提交与排名的拉取与合并。
- NowCoder API 封装：封装 NowCoder 的 HTTP 接口调用，包括登录、Cookie 管理、分页与重试策略。
- 平台契约与注册表：定义跨平台的统一接口与能力矩阵，并按平台名注册具体适配器实例。
- 特性层同步器：在业务层组织多步骤同步流程（如分页拉取、去重、合并、缓存）。
- HTTP 客户端：提供带超时、重试、错误包装与日志的基础网络能力。

章节来源
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

## 架构总览
下图展示了从 API 路由到 NowCoder 适配器的完整调用链，涵盖认证、会话、数据拉取与返回的统一流程。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "API 路由"
participant Sync as "特性同步器"
participant Adapter as "NowCoder 适配器"
participant NC_API as "NowCoder API 封装"
participant HTTP as "HTTP 客户端"
Client->>Route : "发起请求用户/竞赛/提交/刷新"
Route->>Sync : "调用对应同步逻辑"
Sync->>Adapter : "调用适配器方法"
Adapter->>NC_API : "构造请求含 Cookie/鉴权"
NC_API->>HTTP : "发送 HTTP 请求"
HTTP-->>NC_API : "返回响应或错误"
NC_API-->>Adapter : "解析为领域模型"
Adapter-->>Sync : "返回标准化数据"
Sync-->>Route : "聚合结果"
Route-->>Client : "返回统一响应"
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

## 详细组件分析

### NowCoder 适配器（adapter.ts）
- 职责
  - 实现平台契约，暴露用户信息、竞赛列表、提交记录、排名历史等能力。
  - 将 NowCoder 原始数据转换为统一领域模型，确保上层一致消费。
  - 编排认证与会话：在需要时触发登录、维护 Cookie。
- 关键流程
  - 用户信息：优先使用缓存；未命中则调用 NowCoder API 抓取并解析 HTML/JSON。
  - 竞赛日历：分页拉取，按时间范围过滤，合并去重后持久化。
  - 提交记录：分页拉取，结合状态码与题目 ID 进行规范化。
  - 排名数据：拉取历史评分，生成时间序列用于可视化。
- 错误处理
  - 网络异常：捕获并重试（指数退避），失败回退至缓存。
  - 解析失败：记录详细上下文，抛出结构化错误以便上层降级。
  - 权限不足：识别特定错误码，提示重新登录。

```mermaid
classDiagram
class NowCoderAdapter {
+获取用户信息()
+获取竞赛列表()
+获取提交记录()
+获取排名历史()
-维护会话()
-解析HTML()
-解析JSON()
}
class PlatformContract {
<<interface>>
+获取用户信息()
+获取竞赛列表()
+获取提交记录()
+获取排名历史()
}
NowCoderAdapter ..|> PlatformContract : "实现"
```

图表来源
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)

章节来源
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)

### NowCoder API 封装（nc-api.ts）
- 职责
  - 封装 NowCoder 的登录、Cookie 管理、分页与重试。
  - 提供统一的请求构建器，注入必要头与参数。
- 关键流程
  - 登录：POST 用户名密码，保存 Cookie 到会话存储。
  - 请求：自动附加 Cookie，处理 401/403 触发重新登录。
  - 分页：根据页码与每页大小循环拉取，直至无更多数据。
  - 重试：对瞬时错误（网络抖动、限流）进行指数退避重试。
- 错误处理
  - 区分网络错误、业务错误与解析错误，向上层返回结构化错误对象。
  - 记录关键路径日志，便于定位问题。

```mermaid
flowchart TD
Start(["开始"]) --> BuildReq["构建请求URL/Headers/Body"]
BuildReq --> SendReq["发送 HTTP 请求"]
SendReq --> Resp{"响应状态"}
Resp --> |200 OK| Parse["解析 JSON/HTML"]
Resp --> |401/403| ReAuth["重新登录并刷新 Cookie"]
Resp --> |其他错误| RetryCheck{"是否可重试？"}
RetryCheck --> |是| Backoff["指数退避等待"]
Backoff --> SendReq
RetryCheck --> |否| ReturnErr["返回结构化错误"]
Parse --> ReturnData["返回领域模型"]
ReAuth --> SendReq
ReturnData --> End(["结束"])
ReturnErr --> End
```

图表来源
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

章节来源
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

### 特性层同步器（提交与竞赛）
- 提交同步（submissionSync.ts）
  - 分页拉取提交记录，按用户与时间窗口过滤。
  - 字段映射与校验，去重与增量更新。
  - 失败重试与降级策略（优先缓存）。
- 竞赛同步（contestSync.ts）
  - 拉取竞赛列表，按时间范围裁剪。
  - 合并本地与远端数据，保持唯一性与一致性。
  - 支持增量刷新与全量刷新两种模式。

```mermaid
sequenceDiagram
participant Route as "API 路由"
participant Sync as "提交/竞赛同步器"
participant Adapter as "NowCoder 适配器"
participant NC_API as "NowCoder API 封装"
participant Cache as "缓存/存储"
Route->>Sync : "触发同步用户/竞赛/提交"
Sync->>Cache : "检查缓存有效性"
alt 缓存有效
Cache-->>Sync : "返回缓存数据"
else 缓存失效
Sync->>Adapter : "调用适配器拉取"
Adapter->>NC_API : "发起请求含 Cookie"
NC_API-->>Adapter : "返回原始数据"
Adapter-->>Sync : "返回领域模型"
Sync->>Cache : "写入缓存"
end
Sync-->>Route : "返回聚合结果"
```

图表来源
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)

章节来源
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)

### API 路由（入口）
- /api/submissions：接收提交查询参数，调用提交同步器，返回标准化提交列表。
- /api/contests：接收时间范围与分页参数，调用竞赛同步器，返回竞赛日历数据。
- /api/user：获取用户信息与基础统计，必要时触发登录与会话初始化。
- /api/cron/refresh：定时任务入口，批量刷新各平台数据，包含幂等与并发控制。

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

### 领域模型与平台契约
- 平台契约定义了跨平台统一的能力边界与方法签名，确保上层无需关心具体平台差异。
- 领域模型抽象了用户、竞赛、提交、排名等实体，保证数据一致性。

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

## 依赖关系分析
NowCoder 适配器依赖 HTTP 客户端进行网络通信，并通过 API 封装处理认证与会话。特性层同步器编排适配器调用，API 路由作为外部入口。

```mermaid
graph LR
RouteSub["/api/submissions"] --> SubSync["提交同步"]
RouteContest["/api/contests"] --> ContestSync["竞赛同步"]
RouteUser["/api/user"] --> UserFetch["用户信息"]
RouteCron["/api/cron/refresh"] --> BatchRefresh["批量刷新"]
SubSync --> Adapter["NowCoder 适配器"]
ContestSync --> Adapter
UserFetch --> Adapter
Adapter --> NC_API["NowCoder API 封装"]
NC_API --> HTTP["HTTP 客户端"]
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

章节来源
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)

## 性能考虑
- 缓存策略
  - 用户信息、竞赛列表与提交记录均支持缓存，减少重复请求。
  - 设置合理的过期时间与版本号，避免脏读。
- 分页与批处理
  - 采用分页拉取，限制单次请求大小，避免大响应阻塞。
  - 批量刷新任务分片执行，降低峰值压力。
- 重试与退避
  - 对瞬时错误实施指数退避重试，避免雪崩。
  - 设置最大重试次数与超时阈值，防止长时间挂起。
- 并发控制
  - 对同一用户的并发请求进行互斥，避免重复拉取。
  - 限制全局并发度，保护下游服务。
- 监控与日志
  - 记录关键指标：请求耗时、成功率、错误类型分布。
  - 输出结构化日志，便于追踪与告警。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 登录失败：检查用户名密码与验证码，确认 Cookie 是否正确保存。
  - 权限不足：识别 401/403 错误，触发重新登录流程。
  - 解析失败：核对 HTML/JSON 结构变化，更新解析逻辑。
  - 限流与超时：调整重试间隔与超时配置，观察限流策略。
- 调试建议
  - 启用详细日志，记录请求 URL、参数与响应体摘要。
  - 使用测试夹具验证解析逻辑，对比期望与真实响应。
  - 逐步隔离问题：先验证 HTTP 客户端，再验证 API 封装，最后验证适配器。

章节来源
- [tests/nowcoder-adapter.test.mjs](file://tests/nowcoder-adapter.test.mjs)
- [tests/fixtures/platforms/nowcoder/profile.ok.html](file://tests/fixtures/platforms/nowcoder/profile.ok.html)
- [tests/fixtures/platforms/nowcoder/submissions.ok.json](file://tests/fixtures/platforms/nowcoder/submissions.ok.json)
- [tests/fixtures/platforms/nowcoder/rating-history.ok.json](file://tests/fixtures/platforms/nowcoder/rating-history.ok.json)
- [tests/fixtures/platforms/nowcoder/contests.ok.json](file://tests/fixtures/platforms/nowcoder/contests.ok.json)

## 结论
NowCoder 适配器通过清晰的层次划分与统一的契约设计，实现了稳定的平台集成。借助 HTTP 客户端与 API 封装，完成了认证、会话、分页与重试等关键能力。特性层同步器确保了数据的正确性与一致性。建议在现有基础上继续完善监控与日志体系，提升可观测性与可维护性。

[本节为总结，不直接分析具体文件]

## 附录
- 术语说明
  - 适配器：将第三方平台 API 转换为统一领域模型的组件。
  - 契约：跨平台统一接口定义，确保行为一致。
  - 同步器：编排数据拉取、合并与缓存的业务逻辑。
- 参考文件
  - 平台适配器：src/platforms/nowcoder/adapter.ts
  - API 封装：src/lib/nc-api.ts
  - 契约与注册表：src/platforms/contracts.ts、src/platforms/registry.ts
  - 领域模型：src/domain/platform.ts
  - 同步器：src/features/submissions/submissionSync.ts、src/features/contests/contestSync.ts
  - API 路由：src/app/api/submissions/route.ts、src/app/api/contests/route.ts、src/app/api/user/route.ts、src/app/api/cron/refresh/route.ts
  - HTTP 客户端：src/infrastructure/http/client.ts
  - 测试夹具与用例：tests/fixtures/platforms/nowcoder/*、tests/nowcoder-adapter.test.mjs

[本节为附录，不直接分析具体文件]