# API 概览与设计原则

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
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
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
本文件面向 CP-Blog 的 API 系统，基于 Next.js App Router 的 RESTful API 设计模式进行概览说明。内容涵盖：
- HTTP 方法使用规范与 URL 路径设计规范
- 请求参数处理策略与响应格式标准化
- 中间件机制、认证授权流程与错误处理策略
- 请求验证、数据转换与安全考虑
- API 版本管理、限流控制与缓存策略的最佳实践

目标是帮助开发者快速理解并遵循统一的 API 设计与实现约定，确保接口一致性、可维护性与安全性。

## 项目结构
API 路由采用 Next.js App Router 的文件路由约定，每个资源或子资源以 route.ts 暴露 GET/POST/PUT/DELETE 等方法。公共能力集中在 lib 层（验证、安全、限流、存储等），基础设施通过 prisma.ts 访问数据库，storage.ts 负责文件上传与存储。

```mermaid
graph TB
subgraph "Next.js App Router"
A["api/contests/route.ts"]
B["api/user/route.ts"]
C["api/submissions/route.ts"]
D["api/spaces/route.ts"]
E["api/profile/route.ts"]
F["api/upload-avatar/route.ts"]
G["api/watch-targets/route.ts"]
H["api/cron/refresh/route.ts"]
end
subgraph "共享库"
V["lib/validation.ts"]
S["lib/request-security.ts"]
R["lib/rate-limit.ts"]
P["lib/prisma.ts"]
ST["lib/storage.ts"]
CL["lib/content-length.ts"]
end
A --> V
A --> S
A --> R
A --> P
B --> V
B --> S
B --> R
B --> P
C --> V
C --> S
C --> R
C --> P
D --> V
D --> S
D --> R
D --> P
E --> V
E --> S
E --> R
E --> P
F --> V
F --> S
F --> R
F --> ST
G --> V
G --> S
G --> R
G --> P
H --> S
H --> R
H --> P
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

章节来源
- [next.config.ts](file://next.config.ts)

## 核心组件
- 路由处理器（route.ts）：每个 API 端点一个文件，按 HTTP 方法导出函数，统一接收请求上下文，返回标准化响应。
- 验证器（validation.ts）：集中定义请求体、查询参数、路径参数的校验规则与错误信息。
- 安全工具（request-security.ts）：提供鉴权、权限检查、输入清洗、CORS/安全头设置等。
- 限流器（rate-limit.ts）：基于 IP/用户维度的请求频率限制，防止滥用。
- 数据库客户端（prisma.ts）：封装 Prisma 客户端，提供事务、重试、连接池配置。
- 存储（storage.ts）：文件上传、大小限制、类型白名单、路径生成与清理。
- 内容长度（content-length.ts）：统一计算响应体长度，便于日志与限流统计。

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 架构总览
API 请求从 Next.js App Router 进入对应 route.ts，依次经过安全校验、限流、参数验证，再调用领域服务或数据库操作，最后返回统一格式的 JSON 响应。文件上传类接口会经由 storage.ts 持久化到磁盘或对象存储。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "API 路由处理器"
participant Security as "安全模块"
participant RateLimit as "限流模块"
participant Validator as "验证模块"
participant DB as "数据库客户端"
participant Storage as "存储模块"
Client->>Route : "HTTP 请求"
Route->>Security : "鉴权与权限检查"
Security-->>Route : "用户上下文/权限结果"
Route->>RateLimit : "检查速率限制"
RateLimit-->>Route : "允许/拒绝"
Route->>Validator : "校验请求参数/体"
Validator-->>Route : "校验结果"
alt "需要写文件"
Route->>Storage : "保存文件/生成元数据"
Storage-->>Route : "文件路径/URL"
end
Route->>DB : "读取/写入数据"
DB-->>Route : "业务数据"
Route-->>Client : "标准化 JSON 响应"
```

图表来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

## 详细组件分析

### 通用 API 路由设计模式
- HTTP 方法规范
  - GET：获取资源列表或详情，只读，幂等。
  - POST：创建新资源，非幂等。
  - PUT/PATCH：更新资源，幂等。
  - DELETE：删除资源，幂等。
- URL 路径设计
  - 名词复数表示资源集合，如 /api/users、/api/submissions。
  - 子资源用层级表达，如 /api/user/:id/contest-history。
  - 避免动词出现在路径中，使用 HTTP 方法表达动作。
- 请求参数处理
  - 查询参数用于过滤、分页、排序；路径参数用于标识资源。
  - 请求体用于创建/更新时的结构化数据。
  - 所有参数必须经 validation.ts 校验，失败返回统一错误码。
- 响应格式标准化
  - 成功：{ code, data }
  - 错误：{ code, message, details? }
  - 分页：{ code, data, pagination: { page, pageSize, total } }

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

### 认证与授权流程
- 认证：从请求头或 Cookie 提取令牌，校验签名与有效期，建立用户上下文。
- 授权：基于角色或资源所有权判断是否允许操作，例如 profile/ownership。
- 安全头：设置 CORS、X-Content-Type-Options、X-Frame-Options 等。
- 敏感信息：不在日志中输出密码、令牌等。

```mermaid
flowchart TD
Start(["进入路由"]) --> CheckAuth["解析并校验令牌"]
CheckAuth --> AuthOK{"认证通过?"}
AuthOK --> |否| Return401["返回 401 未认证"]
AuthOK --> |是| CheckPerm["检查权限/所有权"]
CheckPerm --> PermOK{"授权通过?"}
PermOK --> |否| Return403["返回 403 禁止访问"]
PermOK --> |是| Proceed["继续业务逻辑"]
Proceed --> End(["返回响应"])
```

图表来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

### 请求验证与数据转换
- 校验策略：对路径、查询、请求体分别定义 schema，统一错误消息。
- 数据转换：将外部平台数据转换为内部领域模型，保证一致性。
- 空值与默认值：缺失字段提供默认值或明确报错。
- 类型安全：使用 TypeScript 严格模式，减少运行时错误。

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)

### 文件上传与存储
- 支持头像上传，限制文件大小、MIME 类型与扩展名。
- 生成唯一文件名，避免覆盖与注入攻击。
- 返回可访问的 URL 或相对路径，供前端渲染。
- 清理过期或无效文件，释放空间。

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

### 定时任务与后台刷新
- cron/refresh 用于周期性同步或刷新数据，通常由外部调度器触发。
- 需具备最小权限与访问控制，避免被恶意调用。
- 记录执行日志与指标，便于监控与排障。

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

### 用户与竞赛相关 API
- 用户信息：查询、更新个人档案，受鉴权保护。
- 竞赛列表：分页、筛选、排序，支持缓存提升性能。
- 提交记录：按用户或竞赛维度查询，支持时间范围过滤。
- 关注目标：订阅/取消订阅，实时性要求高，注意并发与一致性。

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

## 依赖关系分析
- 路由层依赖 lib 层的验证、安全、限流、存储与数据库客户端。
- 数据库客户端集中管理连接与事务，避免重复初始化。
- 存储模块抽象文件读写，便于替换后端存储实现。
- 限流模块可按 IP、用户、端点维度配置阈值。

```mermaid
graph LR
Route["API 路由"] --> Validation["验证模块"]
Route --> Security["安全模块"]
Route --> RateLimit["限流模块"]
Route --> Prisma["数据库客户端"]
Route --> Storage["存储模块"]
Prisma --> DB[("数据库")]
Storage --> Disk["文件系统/对象存储"]
```

图表来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

章节来源
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 性能考量
- 缓存策略
  - 读多写少的数据（如竞赛列表、用户公开信息）使用短期缓存，结合 ETag/Last-Modified 减少带宽。
  - 热点数据使用内存缓存或 Redis，设置合理的 TTL 与失效策略。
- 分页与增量加载
  - 列表接口强制分页，避免大结果集传输。
  - 支持游标或时间戳增量拉取，降低服务器压力。
- 数据库优化
  - 合理使用索引，避免 N+1 查询。
  - 批量写入与事务合并，减少锁竞争。
- 压缩与传输
  - 启用 gzip/brotli 压缩，减小响应体积。
  - 合理设置 Content-Length，便于客户端进度显示。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见错误码
  - 400：参数校验失败，查看 validation 错误详情。
  - 401：未认证，检查令牌有效性与来源。
  - 403：无权限，检查角色或资源所有权。
  - 429：触发限流，检查 rate-limit 配置与客户端频率。
  - 500：服务端异常，查看日志与堆栈。
- 诊断步骤
  - 开启调试日志，记录请求 ID、用户 ID、耗时。
  - 检查数据库连接池与慢查询。
  - 确认存储路径与权限。
  - 核对限流阈值与黑名单策略。

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

## 结论
CP-Blog 的 API 系统基于 Next.js App Router 实现了清晰的 RESTful 分层与统一的验证、安全、限流与存储能力。通过标准化的请求与响应格式、严格的参数校验与权限控制，以及完善的错误处理与性能优化策略，确保了接口的稳定性、可扩展性与安全性。建议后续持续完善 API 版本管理与文档自动化，进一步提升协作效率与用户体验。

[本节为总结性内容，不直接分析具体文件]

## 附录

### API 版本管理策略
- 路径前缀：/api/v1/...，向后兼容时新增 v2。
- 头部协商：Accept-Version 与 X-API-Version。
- 废弃通知：在响应头中返回 Deprecation 与 Sunset 时间。

### 限流控制最佳实践
- 维度：IP、用户、端点、租户。
- 算法：滑动窗口或令牌桶。
- 响应：429 附带 Retry-After。

### 缓存策略最佳实践
- 浏览器缓存：Cache-Control、ETag。
- 服务端缓存：内存/Redis，TTL 与失效键管理。
- CDN：静态资源与只读接口缓存。

[本节为通用指导，不直接分析具体文件]