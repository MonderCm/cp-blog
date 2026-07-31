# API 参考文档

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
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/features/favorites/repository.ts](file://src/features/favorites/repository.ts)
- [src/features/settings/repository.ts](file://src/features/settings/repository.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)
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
本文件为 CP-Blog 的完整 API 参考文档，覆盖 RESTful 端点、认证与鉴权、请求/响应模式、错误处理、速率限制、版本管理与兼容性策略。同时提供 WebSocket 实时通信协议说明（如实现存在），以及客户端使用示例与迁移指南。

## 项目结构
本项目采用 Next.js App Router 组织 API：每个路由以 src/app/api/<资源>/<操作>/route.ts 形式暴露。数据层通过 Prisma 访问 SQLite，平台适配器负责从 AtCoder、Codeforces、NowCoder 等外部平台拉取数据并合并到本地缓存。

```mermaid
graph TB
Client["客户端"] --> API["Next.js API Routes<br/>src/app/api/*"]
API --> RateLimit["速率限制<br/>src/lib/rate-limit.ts"]
API --> Security["请求安全校验<br/>src/lib/request-security.ts"]
API --> DB["数据库(Prisma)<br/>src/lib/prisma.ts / prisma/schema.prisma"]
API --> Sync["同步服务<br/>features/*/sync.ts"]
Sync --> Platforms["平台适配器<br/>platforms/* / lib/*-api.ts"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- API 路由层：基于 Next.js App Router 的模块化路由，按资源划分目录，统一返回 JSON。
- 安全与限流：统一的请求安全校验与速率限制中间件逻辑，保护敏感接口与写操作。
- 数据持久化：Prisma + SQLite 作为本地存储，支持用户设置、收藏夹、提交缓存等。
- 平台适配：AtCoder、Codeforces、NowCoder 等平台的数据抓取与标准化。
- 同步任务：定时刷新与增量同步，保证数据新鲜度。

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 架构总览
API 层接收 HTTP 请求，进行鉴权与速率限制后，调用领域服务或仓库层读写数据；读多写少场景下优先走缓存与增量同步；对外部平台的访问通过适配器封装，屏蔽差异。

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由"
participant S as "安全/限流"
participant D as "数据库/缓存"
participant P as "平台适配器"
C->>R : "HTTP 请求"
R->>S : "鉴权/限流"
alt "需要外部数据"
R->>P : "拉取/同步"
P-->>R : "标准化数据"
end
R->>D : "读取/写入"
D-->>R : "结果"
R-->>C : "JSON 响应"
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)

## 详细组件分析

### 竞赛管理 API
- 端点
  - GET /api/contests
  - POST /api/contests（可选：触发同步）
- 方法
  - GET 获取竞赛列表（支持分页、筛选）
  - POST 触发竞赛数据同步（需鉴权）
- 认证
  - 写操作需携带会话令牌或 API Key（由 request-security 校验）
- 请求/响应
  - 请求参数：page、pageSize、status、platform 等查询参数
  - 响应体：包含竞赛条目数组与分页元信息
- 错误码
  - 401 未授权、403 权限不足、429 限流、500 服务器错误

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 用户信息 API
- 端点
  - GET /api/user
  - PUT /api/user（更新基本信息）
  - GET /api/user/contest-history
- 方法
  - GET 获取当前用户资料
  - PUT 更新用户资料（需鉴权）
  - GET 获取用户参赛历史（分页）
- 认证
  - 读操作可匿名（视配置而定），写操作需鉴权
- 请求/响应
  - 请求参数：userId、platform、since/until 等
  - 响应体：用户对象、历史记录列表

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 提交记录 API
- 端点
  - GET /api/submissions
  - POST /api/submissions（可选：触发同步）
- 方法
  - GET 获取提交列表（支持按用户、平台、状态过滤）
  - POST 触发提交数据同步（需鉴权）
- 认证
  - 写操作需鉴权
- 请求/响应
  - 请求参数：userId、platform、status、page、pageSize
  - 响应体：提交条目数组、统计摘要

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 收藏夹 API
- 端点
  - GET /api/favorites（若存在路由）
  - POST /api/favorites（添加收藏）
  - DELETE /api/favorites/:id（移除收藏）
- 说明
  - 若路由不存在，可通过 profile/ownership 或 user 相关接口间接管理
- 认证
  - 写操作需鉴权
- 请求/响应
  - 请求体：resourceType、resourceId
  - 响应体：收藏项列表或操作结果

章节来源
- [src/features/favorites/repository.ts](file://src/features/favorites/repository.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 设置 API
- 端点
  - GET /api/settings（若存在路由）
  - PUT /api/settings（更新设置）
- 说明
  - 设置通常落库或通过本地存储实现，受鉴权控制
- 认证
  - 写操作需鉴权
- 请求/响应
  - 请求体：key-value 配置对象
  - 响应体：更新后的设置

章节来源
- [src/features/settings/repository.ts](file://src/features/settings/repository.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 头像上传 API
- 端点
  - POST /api/upload-avatar
- 方法
  - 上传用户头像（multipart/form-data）
- 认证
  - 需鉴权
- 请求/响应
  - 请求体：avatar 文件
  - 响应体：头像 URL

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 空间与关注目标 API
- 端点
  - GET /api/spaces
  - GET /api/watch-targets
  - POST /api/watch-targets
  - GET /api/watch-targets/submissions
- 方法
  - spaces：获取空间列表或详情
  - watch-targets：管理关注目标（用户/竞赛）
  - watch-targets/submissions：获取关注目标的提交动态
- 认证
  - 写操作需鉴权
- 请求/响应
  - 请求参数：targetId、type、page、pageSize
  - 响应体：目标列表、提交摘要

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 个人资料与所有权 API
- 端点
  - GET /api/profile
  - GET /api/profile/ownership
- 方法
  - profile：获取当前用户资料
  - ownership：验证资源所有权（用于跨域或协作场景）
- 认证
  - 读操作可匿名（视配置），所有权校验需鉴权
- 请求/响应
  - 请求参数：userId、resourceId
  - 响应体：用户资料、所有权布尔值

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 定时刷新 API
- 端点
  - POST /api/cron/refresh
- 方法
  - 触发全量或增量数据刷新（竞赛、提交、评分等）
- 认证
  - 仅服务端或管理员可用（强鉴权）
- 请求/响应
  - 请求体：{ scope: "all|contests|submissions|ratings", force?: boolean }
  - 响应体：任务启动结果与预计完成时间

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

### WebSocket 实时通信
- 说明
  - 若实现 WebSocket，建议遵循以下约定：
    - 连接建立：ws://host/ws?token=...
    - 消息格式：{ type, payload, ts }
    - 事件类型：submission_update、rating_update、contest_start、error
    - 心跳：每 30s 发送 ping，服务端回 pong
- 注意
  - 当前代码库未发现显式 WS 路由，如需启用请新增 ws 路由并在鉴权后订阅频道

[本节为概念性说明，不直接分析具体文件]

## 依赖关系分析
API 路由依赖安全校验、速率限制、数据库与平台适配器。同步任务依赖各平台 API 与本地缓存。

```mermaid
graph LR
ContestsRoute["/api/contests"] --> Security["request-security"]
ContestsRoute --> RateLimit["rate-limit"]
ContestsRoute --> DB["prisma"]
ContestsRoute --> ContestSync["contestSync"]
SubmissionsRoute["/api/submissions"] --> Security
SubmissionsRoute --> RateLimit
SubmissionsRoute --> DB
SubmissionsRoute --> SubmissionSync["submissionSync"]
ContestSync --> PlatformContracts["platforms/contracts"]
SubmissionSync --> PlatformContracts
PlatformContracts --> ATC["atc-api"]
PlatformContracts --> CF["cf-api"]
PlatformContracts --> NC["nc-api"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/nc-api.ts](file://src/lib/nc-api.ts)

## 性能考虑
- 缓存策略
  - 读多写少接口优先命中缓存，减少数据库与外部平台调用
  - 对热点数据（竞赛列表、热门提交）设置短 TTL
- 增量同步
  - 使用 since/updated_at 字段避免全量拉取
  - 失败重试与退避策略
- 数据库优化
  - 合理索引 userId、platform、status、createdAt
  - 分页查询限制 pageSize 上限
- 限流与背压
  - 按 IP/用户维度限流，突发流量时返回 429
  - 长耗时任务异步化，避免阻塞请求

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见错误
  - 401/403：检查令牌有效性、权限范围
  - 429：降低请求频率或升级配额
  - 500：查看服务端日志，确认数据库连接与平台 API 可用性
- 调试步骤
  - 开启详细日志，记录请求 ID、耗时、错误堆栈
  - 使用 /api/debug（若存在）获取运行时信息
  - 验证平台适配器连通性与数据格式

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 结论
CP-Blog 的 API 以 Next.js App Router 为核心，结合安全校验、速率限制与平台适配器，提供竞赛、用户、提交、收藏夹、设置等能力。建议在生产环境启用强鉴权、完善监控与告警，并按需扩展 WebSocket 实时能力。

[本节为总结，不直接分析具体文件]

## 附录

### 认证与鉴权
- 方式
  - Cookie Session 或 Bearer Token（API Key）
- 头字段
  - Authorization: Bearer <token>
  - X-API-Key: <key>（可选）
- 鉴权流程
  - 校验令牌签名与有效期
  - 解析用户上下文并注入到请求
  - 资源级权限校验（如 ownership）

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 速率限制
- 策略
  - 按 IP/用户维度计数，窗口内最大请求数
  - 不同端点可配置不同阈值
- 响应
  - 超限返回 429，附带 Retry-After
- 配置
  - 默认全局限制，敏感接口更严格

章节来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

### 错误模型
- 标准错误体
  - { code, message, details?, requestId? }
- 常用状态码
  - 200/201 成功
  - 400 参数错误
  - 401/403 鉴权失败
  - 404 资源不存在
  - 429 限流
  - 500/502/503 服务器错误

[本节为通用规范，不直接分析具体文件]

### 版本管理与兼容性
- 版本策略
  - URL 前缀 /api/v1 或 Header X-API-Version
  - 向后兼容至少一个主版本
- 变更原则
  - 新增字段非破坏性
  - 废弃字段保留至下个主版本
  - 重大变更提供迁移期与公告

[本节为通用规范，不直接分析具体文件]

### 客户端使用示例
- 初始化
  - 设置基础 URL、超时、重试次数
  - 附加 Authorization 头
- 请求示例
  - 获取竞赛列表：GET /api/contests?page=1&pageSize=20
  - 触发同步：POST /api/contests（body: {}）
  - 上传头像：POST /api/upload-avatar（multipart）
- 错误处理
  - 捕获 429 并指数退避
  - 网络异常重试最多 3 次
  - 业务错误根据 code 提示用户

[本节为通用示例，不直接分析具体文件]

### 数据模型概览
- 用户
  - id、username、platform、avatarUrl、updatedAt
- 竞赛
  - id、title、startTime、endTime、platform、url
- 提交
  - id、userId、problemId、status、score、language、createdAt
- 收藏
  - id、userId、resourceType、resourceId、createdAt
- 设置
  - key、value、updatedAt

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)