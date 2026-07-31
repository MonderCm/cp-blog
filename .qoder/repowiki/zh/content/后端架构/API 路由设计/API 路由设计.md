# API 路由设计

<cite>
**本文引用的文件**   
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)
- [next.config.ts](file://next.config.ts)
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
本文件为 CP-Blog 的 API 路由系统提供全面文档，围绕 Next.js App Router 的 RESTful API 设计模式展开，涵盖 HTTP 方法使用规范、URL 路径设计、请求参数处理、中间件机制、认证授权流程、错误处理策略、请求验证、数据转换与响应格式标准化。同时给出各 API 端点的功能说明、参数与返回数据结构、API 版本管理策略、限流控制与缓存策略，以及 API 测试方法与调试工具使用指南。

## 项目结构
CP-Blog 采用 Next.js App Router 组织 API 路由，所有服务端接口位于 src/app/api 目录下，按资源域进行分层：用户、竞赛、提交、空间、关注目标等。通用能力（限流、安全校验、数据库连接、存储）集中在 src/lib 中，供各路由复用。

```mermaid
graph TB
subgraph "API 路由层"
A["/api/contests"] --> B["/api/user"]
B --> C["/api/user/contest-history"]
D["/api/submissions"]
E["/api/spaces"]
F["/api/profile"]
F --> G["/api/profile/ownership"]
H["/api/watch-targets"]
H --> I["/api/watch-targets/submissions"]
J["/api/upload-avatar"]
K["/api/cron/refresh"]
end
subgraph "共享能力"
L["限流 rate-limit.ts"]
M["安全 request-security.ts"]
N["验证 validation.ts"]
O["数据库 prisma.ts"]
P["存储 storage.ts"]
Q["重试 database-retry.ts"]
R["内容长度 content-length.ts"]
end
A --- L
A --- M
A --- N
A --- O
A --- P
D --- L
D --- M
D --- N
D --- O
D --- P
F --- L
F --- M
F --- N
F --- O
F --- P
H --- L
H --- M
H --- N
H --- O
H --- P
J --- L
J --- M
J --- N
J --- P
K --- L
K --- M
K --- N
K --- O
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 核心组件
- 路由层：每个资源一个 route.ts 文件，暴露 GET/POST/PUT/DELETE 等方法，遵循 RESTful 语义。
- 中间件与横切关注点：通过共享库实现限流、安全校验、输入验证、数据库重试、内容长度限制等。
- 数据访问：基于 Prisma 客户端统一访问数据库；上传与静态资源通过 storage 抽象。
- 配置：Next.js 配置文件用于全局设置（如最大请求体大小）。

章节来源
- [next.config.ts](file://next.config.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 架构总览
下图展示了从客户端到 API 路由再到数据层的典型调用链，体现中间件、验证、鉴权、限流与错误处理的协作方式。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "API 路由"
participant Limiter as "限流器"
participant Security as "安全校验"
participant Validator as "输入验证"
participant DB as "数据库(Prisma)"
participant Storage as "存储服务"
Client->>Route : "HTTP 请求"
Route->>Limiter : "检查速率限制"
Limiter-->>Route : "允许/拒绝"
Route->>Security : "身份与权限校验"
Security-->>Route : "上下文/用户信息"
Route->>Validator : "参数与载荷校验"
Validator-->>Route : "通过/错误"
alt 读取数据
Route->>DB : "查询数据"
DB-->>Route : "结果集"
else 写入数据
Route->>DB : "持久化操作"
DB-->>Route : "成功/失败"
opt 文件上传
Route->>Storage : "保存文件"
Storage-->>Route : "文件元数据"
end
end
Route-->>Client : "标准化响应"
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

## 详细组件分析

### 竞赛 API（/api/contests）
- 职责：获取竞赛列表、详情或同步外部平台数据。
- HTTP 方法：GET（列表/详情）、POST（触发同步）。
- 参数：查询参数（分页、筛选）、请求头（鉴权）。
- 响应：标准化 JSON，包含数据与状态码。
- 错误：参数校验失败、权限不足、外部服务异常。

```mermaid
flowchart TD
Start(["进入 /api/contests"]) --> CheckAuth["鉴权检查"]
CheckAuth --> |通过| Validate["参数校验"]
CheckAuth --> |失败| ErrAuth["返回 401/403"]
Validate --> |通过| Action{"动作"}
Validate --> |失败| ErrParam["返回 400"]
Action --> |GET| Fetch["查询/聚合数据"]
Action --> |POST| Sync["触发外部同步"]
Fetch --> Ok["返回 200 + 数据"]
Sync --> Ok
ErrAuth --> End(["结束"])
ErrParam --> End
Ok --> End
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)

### 用户 API（/api/user, /api/user/contest-history）
- 职责：用户信息查询、竞赛历史统计。
- HTTP 方法：GET（用户信息、历史）。
- 参数：路径参数（用户标识）、查询参数（时间范围、分页）。
- 响应：用户对象、历史记录列表。
- 错误：未找到用户、权限不足、数据源不可用。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant UserRoute as "/api/user"
participant HistoryRoute as "/api/user/contest-history"
participant Sec as "安全校验"
participant DB as "数据库"
Client->>UserRoute : "GET /api/user?userId=..."
UserRoute->>Sec : "校验身份与权限"
Sec-->>UserRoute : "用户上下文"
UserRoute->>DB : "查询用户信息"
DB-->>UserRoute : "用户数据"
UserRoute-->>Client : "200 + 用户对象"
Client->>HistoryRoute : "GET /api/user/contest-history?userId=...&range=..."
HistoryRoute->>Sec : "校验身份与权限"
HistoryRoute->>DB : "查询竞赛历史"
DB-->>HistoryRoute : "历史数据"
HistoryRoute-->>Client : "200 + 历史列表"
```

图表来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)

### 提交记录 API（/api/submissions）
- 职责：提交记录的增删改查与过滤。
- HTTP 方法：GET（列表/详情）、POST（新增）、PUT（更新）、DELETE（删除）。
- 参数：查询参数（用户、平台、状态、时间）、JSON 载荷（新增/更新字段）。
- 响应：提交对象或列表，分页元数据。
- 错误：参数非法、权限不足、并发冲突。

```mermaid
flowchart TD
S(["进入 /api/submissions"]) --> Auth["鉴权"]
Auth --> |通过| V["校验载荷/参数"]
Auth --> |失败| E1["401/403"]
V --> |通过| Op{"操作类型"}
V --> |失败| E2["400"]
Op --> |GET| Read["读取提交记录"]
Op --> |POST| Create["创建提交"]
Op --> |PUT| Update["更新提交"]
Op --> |DELETE| Remove["删除提交"]
Read --> OK["200 + 数据"]
Create --> OK
Update --> OK
Remove --> OK
E1 --> End(["结束"])
E2 --> End
OK --> End
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)

### 空间 API（/api/spaces）
- 职责：空间资源的 CRUD 与成员管理。
- HTTP 方法：GET、POST、PUT、DELETE。
- 参数：路径参数（空间 ID）、查询参数（成员筛选）、JSON 载荷（空间信息）。
- 响应：空间对象、成员列表。
- 错误：权限不足、资源不存在。

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)

### 头像上传 API（/api/upload-avatar）
- 职责：接收并保存用户头像文件，返回可访问 URL。
- HTTP 方法：POST（multipart/form-data）。
- 参数：文件字段、用户标识、可选元数据。
- 响应：文件 URL、尺寸、哈希等元数据。
- 错误：文件过大、类型不支持、存储失败。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Upload as "/api/upload-avatar"
participant Sec as "安全校验"
participant Store as "存储服务"
Client->>Upload : "POST multipart/form-data"
Upload->>Sec : "校验身份"
Sec-->>Upload : "用户上下文"
Upload->>Store : "保存文件并生成 URL"
Store-->>Upload : "文件元数据"
Upload-->>Client : "201 + {url, meta}"
```

图表来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)

### 个人资料与所有权 API（/api/profile, /api/profile/ownership）
- 职责：个人资料读写、所有权校验。
- HTTP 方法：GET、POST、PUT、DELETE。
- 参数：路径参数（用户 ID）、JSON 载荷（资料字段）。
- 响应：个人资料对象、所有权布尔值。
- 错误：权限不足、数据不一致。

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

### 关注目标 API（/api/watch-targets, /api/watch-targets/submissions）
- 职责：管理关注的目标（用户/竞赛/题目），并拉取相关提交。
- HTTP 方法：GET（列表/详情）、POST（新增关注）、DELETE（取消关注）。
- 参数：路径参数（目标 ID）、查询参数（类型、状态）。
- 响应：关注列表、提交摘要。
- 错误：重复关注、目标不存在。

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

### 定时任务刷新 API（/api/cron/refresh）
- 职责：后台定时任务入口，触发数据刷新与同步。
- HTTP 方法：POST（受保护）。
- 参数：无或最小化参数（任务名、批次）。
- 响应：任务执行状态与结果摘要。
- 错误：权限不足、任务执行失败。

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 依赖关系分析
- 路由层依赖共享库：限流、安全、验证、数据库、存储。
- 数据库访问集中化：Prisma 客户端在路由中复用，确保事务与一致性。
- 存储抽象：上传与静态资源通过 storage 模块解耦具体实现。
- 配置项：Next.js 配置影响请求体大小与超时等运行时行为。

```mermaid
graph LR
Route["API 路由"] --> RL["rate-limit.ts"]
Route --> RS["request-security.ts"]
Route --> VL["validation.ts"]
Route --> PR["prisma.ts"]
Route --> ST["storage.ts"]
Route --> DR["database-retry.ts"]
Route --> CL["content-length.ts"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

章节来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 性能考量
- 限流控制：对高频端点实施速率限制，避免滥用与雪崩。
- 数据库重试：对瞬时失败进行指数退避重试，提高稳定性。
- 内容长度限制：限制请求体大小，减少内存占用与解析开销。
- 缓存策略：对读多写少的数据（如竞赛列表、用户信息）引入缓存层，降低数据库压力。
- 异步与批处理：批量同步与合并数据，减少网络往返与锁竞争。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见错误分类：
  - 400 参数错误：检查输入验证规则与必填字段。
  - 401/403 鉴权失败：确认令牌有效性与权限模型。
  - 404 资源不存在：核对路径参数与资源存在性。
  - 429 限流：检查限流阈值与客户端频率。
  - 500 服务器错误：查看日志与数据库重试策略。
- 调试建议：
  - 使用浏览器开发者工具或 curl 发送请求，观察响应头与状态码。
  - 启用详细日志，定位限流、鉴权、验证失败的具体阶段。
  - 针对上传端点，检查文件大小、MIME 类型与存储可用性。
  - 对定时任务，检查调度器与任务队列状态。

章节来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 结论
CP-Blog 的 API 路由系统以 Next.js App Router 为基础，采用清晰的 RESTful 设计与模块化共享能力，实现了高内聚、低耦合的服务端接口。通过统一的限流、鉴权、验证与错误处理，保障了系统的稳定性与可维护性。结合合理的缓存与重试策略，提升了性能与可用性。后续可在 API 版本管理与更细粒度的缓存控制上持续优化。

[本节为总结，不直接分析具体文件]

## 附录

### API 版本管理策略
- 路径前缀：通过 /api/v1/... 进行版本隔离，便于向后兼容与平滑迁移。
- 头部协商：支持 Accept-Version 头，服务端根据版本选择实现。
- 弃用通知：在响应头中返回 Deprecation 与 Sunset 信息，提示客户端升级。

[本节为概念性说明，不直接分析具体文件]

### 限流控制与缓存策略
- 限流：基于 IP/用户维度计数，支持滑动窗口与令牌桶算法。
- 缓存：对只读接口使用内存缓存与 CDN 缓存，设置合理 TTL。
- 失效：在写操作后主动失效相关缓存键，保证一致性。

[本节为概念性说明，不直接分析具体文件]

### API 测试方法与调试工具
- 单元测试：对路由处理器与验证逻辑编写用例，覆盖边界条件。
- 集成测试：模拟数据库与存储服务，端到端验证接口行为。
- 调试工具：使用 Postman、curl、浏览器开发者工具进行手工测试与问题定位。

[本节为概念性说明，不直接分析具体文件]