# API 概览

<cite>
**本文引用的文件**   
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/favorites/repository.ts](file://src/features/favorites/repository.ts)
- [src/features/settings/repository.ts](file://src/features/settings/repository.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向 CP-Blog 的 API 设计与集成，聚焦于 Next.js App Router 下的 RESTful API、认证与鉴权、错误处理、版本管理、请求响应格式、状态码规范以及速率限制策略。文档同时提供客户端集成指南、最佳实践与常见问题解决方案，并给出完整的调用示例与调试技巧，帮助开发者快速、稳定地对接后端服务。

## 项目结构
CP-Blog 采用 Next.js App Router 组织 API：每个路由以 src/app/api/<资源>/<操作>/route.ts 的形式暴露 HTTP 端点。数据访问通过 Prisma 与 SQLite 完成，平台数据同步由 features 层驱动，HTTP 客户端封装在 infrastructure 层。

```mermaid
graph TB
Client["客户端"] --> API["Next.js API Routes<br/>src/app/api/*"]
API --> Security["安全与校验<br/>request-security.ts / validation.ts"]
API --> RateLimit["速率限制<br/>rate-limit.ts"]
API --> Sync["业务逻辑与同步<br/>features/*"]
Sync --> DB["数据库访问<br/>Prisma + SQLite"]
Sync --> HTTP["外部平台 HTTP 客户端<br/>infrastructure/http/client.ts"]
DB --> Storage["持久化存储<br/>SQLite"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

## 核心组件
- API 路由层：基于 Next.js App Router 的 route.ts 文件，按资源划分目录，实现 RESTful 语义（GET/POST/PUT/DELETE）。
- 安全与鉴权：统一的安全中间件与权限校验，确保仅授权用户可访问敏感接口。
- 输入校验：统一的参数与请求体验证，保证数据结构正确性。
- 速率限制：全局或接口级限流，防止滥用与雪崩。
- 业务层：各功能域（竞赛、提交、收藏、设置等）的服务与仓库，负责数据聚合、转换与持久化。
- 基础设施：数据库客户端、HTTP 客户端、缓存与存储抽象。

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)

## 架构总览
API 整体遵循分层设计：路由层接收请求，安全与校验层进行鉴权与参数验证，业务层协调数据同步与领域逻辑，基础设施层提供数据库与外部 HTTP 能力。

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由"
participant S as "安全与校验"
participant B as "业务层"
participant D as "数据库"
participant H as "外部 HTTP"
C->>R : "HTTP 请求"
R->>S : "鉴权与校验"
S-->>R : "通过/拒绝"
alt "通过"
R->>B : "执行业务逻辑"
B->>D : "读写本地数据"
B->>H : "拉取/推送外部平台数据"
H-->>B : "返回结果"
D-->>B : "返回结果"
B-->>R : "业务结果"
R-->>C : "标准化响应"
else "拒绝"
R-->>C : "错误响应"
end
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

## 详细组件分析

### 认证与鉴权机制
- 认证方式：建议采用无状态令牌（如 JWT），在请求头中携带 Authorization 字段。
- 鉴权策略：基于角色与资源的细粒度控制，支持资源所有权校验（例如 profile/ownership）。
- 会话与安全：对敏感接口启用 CSRF 防护、CORS 白名单与请求签名校验。

```mermaid
flowchart TD
Start(["进入路由"]) --> CheckAuth["检查认证令牌"]
CheckAuth --> AuthOK{"认证通过?"}
AuthOK --> |否| Deny["返回 401/403"]
AuthOK --> |是| CheckPerm["校验权限/所有权"]
CheckPerm --> PermOK{"权限通过?"}
PermOK --> |否| Deny
PermOK --> |是| Proceed["继续处理请求"]
```

图表来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

### 输入校验与错误处理
- 输入校验：统一使用 schema 校验，对必填字段、类型、范围进行约束，失败时返回结构化错误。
- 错误处理：集中式错误处理器，区分业务错误与系统错误，输出一致的错误体与状态码。
- 日志与追踪：关键路径记录请求 ID、耗时与异常堆栈，便于问题定位。

```mermaid
flowchart TD
In(["请求入站"]) --> Validate["参数与结构校验"]
Validate --> Valid{"校验通过?"}
Valid --> |否| Err["构造错误响应(400/422)"]
Valid --> |是| Exec["执行业务逻辑"]
Exec --> Ok{"成功?"}
Ok --> |否| BizErr["业务错误(4xx/5xx)"]
Ok --> |是| Resp["返回成功响应(2xx)"]
```

图表来源
- [src/lib/validation.ts](file://src/lib/validation.ts)

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)

### 速率限制策略
- 策略：基于 IP 或用户标识的滑动窗口或令牌桶算法，支持全局与接口级配置。
- 行为：超过阈值返回 429，并在响应头中包含重试时间信息。
- 扩展：支持黑名单、白名单与动态调整。

```mermaid
flowchart TD
Req["新请求"] --> Limit["查询限流计数"]
Limit --> Over{"是否超限?"}
Over --> |是| Throttle["返回 429 + Retry-After"]
Over --> |否| Allow["放行并更新计数"]
```

图表来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

章节来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

### 数据模型与持久化
- 模型定义：通过 Prisma Schema 描述实体与关系，生成类型安全的数据库访问代码。
- 迁移：数据库变更通过迁移脚本管理，确保环境一致性。
- 访问：基础设施层提供统一的数据库客户端，封装连接池与事务。

```mermaid
erDiagram
USER {
uuid id PK
string username UK
string email UK
timestamp created_at
timestamp updated_at
}
CONTEST {
uuid id PK
string platform
string contest_id
string title
timestamp start_time
timestamp end_time
}
SUBMISSION {
uuid id PK
uuid user_id FK
uuid contest_id FK
string problem_id
string status
timestamp submitted_at
}
USER ||--o{ SUBMISSION : "拥有"
CONTEST ||--o{ SUBMISSION : "包含"
```

图表来源
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

### 平台适配与数据同步
- 平台契约：通过 contracts 定义跨平台的数据结构与能力矩阵。
- 适配器：各平台（AtCoder、Codeforces、Nowcoder）提供适配器实现统一接口。
- 同步任务：定时任务与手动触发结合，拉取并合并平台数据到本地。

```mermaid
classDiagram
class PlatformContracts {
+Contest
+Submission
+UserProfile
}
class AtCoderAdapter {
+fetchContests()
+fetchSubmissions()
}
class CodeforcesAdapter {
+fetchContests()
+fetchSubmissions()
}
class NowcoderAdapter {
+fetchContests()
+fetchSubmissions()
}
class Registry {
+register(platform, adapter)
+getAdapter(platform)
}
PlatformContracts <|-- AtCoderAdapter
PlatformContracts <|-- CodeforcesAdapter
PlatformContracts <|-- NowcoderAdapter
Registry --> AtCoderAdapter : "注册/获取"
Registry --> CodeforcesAdapter : "注册/获取"
Registry --> NowcoderAdapter : "注册/获取"
```

图表来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

### API 路由与资源清单
- 竞赛相关：/api/contests（CRUD）、/api/user/contest-history（历史查询）
- 提交相关：/api/submissions（CRUD）、/api/watch-targets/submissions（订阅提交）
- 用户与资料：/api/user（用户信息）、/api/profile（个人资料）、/api/profile/ownership（所有权校验）
- 空间与收藏：/api/spaces（空间管理）、收藏夹与设置仓库
- 上传与工具：/api/upload-avatar（头像上传）、/api/cron/refresh（定时刷新）

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 依赖关系分析
- 路由层依赖安全、校验与限流模块，确保请求在进入业务前满足条件。
- 业务层依赖平台适配器与数据同步服务，协调外部数据与本地存储。
- 基础设施层为上层提供稳定的数据库与 HTTP 能力，屏蔽底层差异。

```mermaid
graph LR
Route["API 路由"] --> Sec["安全与校验"]
Route --> RL["速率限制"]
Route --> Biz["业务层"]
Biz --> Plat["平台适配器"]
Biz --> DB["数据库"]
Biz --> HTTP["外部 HTTP"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

## 性能考量
- 缓存策略：对热点数据（如竞赛列表、评分历史）实施内存与磁盘缓存，减少重复计算与 I/O。
- 分页与过滤：列表接口默认分页，支持关键字与时间范围过滤，降低传输体积。
- 并发与超时：外部平台请求设置合理超时与重试，避免阻塞主线程。
- 数据库优化：索引与查询计划优化，必要时引入只读副本与物化视图。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见错误码
  - 400/422：请求参数错误或校验失败
  - 401/403：未认证或权限不足
  - 429：触发速率限制
  - 5xx：服务器内部错误或上游服务不可用
- 调试技巧
  - 开启请求日志与追踪 ID，关联上下游调用链
  - 使用沙箱环境与测试数据，隔离外部平台影响
  - 针对慢查询与高延迟接口进行性能剖析
- 恢复策略
  - 自动重试与退避，熔断降级保护
  - 数据一致性校验与回滚机制

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

## 结论
CP-Blog 的 API 采用清晰的层次化架构与严格的规范约束，兼顾可扩展性与稳定性。通过统一的认证、校验、限错与限流机制，配合平台适配与数据同步能力，为前端与第三方集成提供了可靠的基础。建议在客户端集成时严格遵循状态码与错误体约定，合理使用分页与缓存，提升用户体验与系统韧性。

[本节为总结性内容，不直接分析具体文件]

## 附录

### 客户端集成指南
- 基础要求
  - 所有请求需携带认证令牌（Authorization: Bearer <token>）
  - 统一 Content-Type 为 application/json（除文件上传）
  - 处理 429 时遵循 Retry-After 提示进行退避重试
- 最佳实践
  - 使用请求拦截器统一添加头部与错误处理
  - 对列表接口实现分页与增量更新
  - 对敏感操作增加二次确认与幂等键
- 常见问题
  - CORS 跨域：确保服务端白名单包含客户端域名
  - 大文件上传：分片上传与断点续传
  - 网络抖动：指数退避与重试上限

[本节为通用指导，不直接分析具体文件]

### 完整 API 调用示例（概念性）
- 获取竞赛列表
  - 方法：GET
  - 路径：/api/contests
  - 查询参数：page、pageSize、platform、status
  - 成功响应：200，包含分页信息与竞赛数组
  - 失败响应：400（参数错误）、401（未认证）、429（限流）
- 提交答案
  - 方法：POST
  - 路径：/api/submissions
  - 请求体：{ contestId, problemId, code, language }
  - 成功响应：201，包含提交 ID 与状态
  - 失败响应：400/422（校验失败）、403（权限不足）、500（服务器错误）
- 上传头像
  - 方法：POST
  - 路径：/api/upload-avatar
  - 请求体：multipart/form-data，字段 avatar
  - 成功响应：201，包含头像 URL
  - 失败响应：400（格式错误）、413（过大）、500（存储失败）

[本节为概念性示例，不直接分析具体文件]

### 调试技巧
- 使用浏览器开发者工具查看请求头、响应头与网络时序
- 在后端开启详细日志，记录请求 ID、耗时与异常堆栈
- 利用 Mock 服务模拟外部平台响应，加速联调
- 对慢接口进行链路追踪，定位瓶颈与超时原因

[本节为通用指导，不直接分析具体文件]