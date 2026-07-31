# 竞赛管理 API

<cite>
**本文引用的文件**
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/openContest.ts](file://src/features/contests/openContest.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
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
本文件为“竞赛管理”相关 API 的权威文档，覆盖以下能力：
- 获取竞赛信息（列表、详情）
- 竞赛注册（发起与状态查询）
- 观看目标管理（创建、更新、删除、同步提交）
- 数据同步与刷新（定时任务）
- 平台适配器集成（AtCoder、Codeforces、NowCoder）

文档包含每个端点的 HTTP 方法、URL 路径、请求参数、响应结构与错误码说明；并给出数据同步机制、缓存策略与性能优化建议，以及请求/响应示例和平台适配器的集成方式。

## 项目结构
与竞赛管理相关的 API 位于 Next.js App Router 的 /api 目录下，采用基于路由的文件组织方式。核心模块包括：
- 竞赛接口：/api/contests
- 观看目标接口：/api/watch-targets 及其子资源 /api/watch-targets/submissions
- 定时刷新：/api/cron/refresh
- 领域服务：features/contests 下的同步、合并、视图与打开竞赛逻辑
- 平台适配器：platforms/* 下的各平台实现与统一契约
- 基础设施：HTTP 客户端、速率限制、有界缓存等

```mermaid
graph TB
Client["客户端"] --> API["Next.js API 路由<br/>/api/contests, /api/watch-targets, /api/cron/refresh"]
API --> ContestsSvc["竞赛服务<br/>contestSync/contestMerge/contestView/openContest"]
API --> WatchTargets["观看目标服务"]
API --> PlatformRegistry["平台注册表<br/>platforms/registry.ts"]
PlatformRegistry --> AtCoder["AtCoder 适配器"]
PlatformRegistry --> Codeforces["Codeforces 适配器"]
PlatformRegistry --> NowCoder["NowCoder 适配器"]
ContestsSvc --> Cache["缓存层<br/>contestCache.ts + bounded-cache.ts"]
ContestsSvc --> DB["数据库<br/>Prisma schema"]
API --> RateLimit["速率限制<br/>rate-limit.ts"]
API --> HttpClient["HTTP 客户端<br/>infrastructure/http/client.ts"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 核心组件
- 竞赛 API 路由：提供竞赛列表与详情查询，支持按平台过滤、分页与排序。
- 观看目标 API 路由：提供观看目标的增删改查，以及与提交记录关联的同步接口。
- 竞赛同步与合并：从平台拉取最新竞赛数据，进行去重与合并，写入本地存储。
- 竞赛视图与打开：将原始数据转换为前端展示模型，并处理“打开竞赛”流程。
- 平台适配器：封装各平台的差异，暴露统一契约供上层调用。
- 缓存与限流：使用有界缓存减少重复请求，通过速率限制保护外部 API。

章节来源
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/openContest.ts](file://src/features/contests/openContest.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 架构总览
下图展示了从客户端到平台的数据流与关键组件交互。

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由<br/>/api/contests"
participant S as "竞赛服务<br/>sync/merge/view"
participant P as "平台注册表"
participant A as "平台适配器"
participant H as "HTTP 客户端"
participant B as "有界缓存"
participant D as "数据库"
C->>R : GET /api/contests?platform=...&page=...
R->>B : 读取缓存键 contest : list : ...
alt 命中缓存
B-->>R : 返回缓存数据
R-->>C : 200 竞赛列表
else 未命中
R->>S : 触发同步与合并
S->>P : 获取指定平台适配器
P-->>S : 返回适配器实例
S->>A : 拉取竞赛数据
A->>H : 发起 HTTP 请求
H-->>A : 返回原始数据
A-->>S : 标准化数据
S->>D : 持久化合并结果
S-->>R : 返回视图模型
R-->>C : 200 竞赛列表
end
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 详细组件分析

### 竞赛信息获取 API
- 方法：GET
- 路径：/api/contests
- 查询参数：
  - platform: 平台标识（如 atcoder、codeforces、nowcoder），可选
  - page: 页码，默认 1
  - pageSize: 每页数量，默认 20
  - sort: 排序字段（如 startTime、name），可选
  - order: 排序方向 asc/desc，默认 desc
- 响应体：
  - data: 竞赛列表数组
  - meta: { total, page, pageSize }
- 错误码：
  - 400 参数校验失败
  - 404 无匹配平台或数据为空
  - 500 服务器内部错误（网络异常、解析失败）

请求示例
- GET /api/contests?platform=codeforces&page=1&pageSize=20&sort=startTime&order=desc

响应示例
- 200 OK
{
  "data": [
    {
      "id": "cf_12345",
      "platform": "codeforces",
      "name": "Codeforces Round #...",
      "startTime": "2026-08-01T10:00:00Z",
      "endTime": "2026-08-01T12:00:00Z",
      "status": "upcoming"
    }
  ],
  "meta": { "total": 120, "page": 1, "pageSize": 20 }
}

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)

### 竞赛详情与打开 API
- 方法：GET
- 路径：/api/contests/:id
- 路径参数：
  - id: 竞赛唯一标识（平台+ID 组合）
- 响应体：
  - data: 竞赛详情对象（含题目列表、规则、链接等）
- 错误码：
  - 404 未找到该竞赛
  - 500 服务器内部错误

请求示例
- GET /api/contests/cf_12345

响应示例
- 200 OK
{
  "data": {
    "id": "cf_12345",
    "platform": "codeforces",
    "name": "Codeforces Round #...",
    "startTime": "2026-08-01T10:00:00Z",
    "endTime": "2026-08-01T12:00:00Z",
    "problems": [
      { "id": "A", "title": "Problem A" },
      { "id": "B", "title": "Problem B" }
    ]
  }
}

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/openContest.ts](file://src/features/contests/openContest.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)

### 竞赛注册 API
- 方法：POST
- 路径：/api/contests/:id/register
- 路径参数：
  - id: 竞赛唯一标识
- 请求体：
  - userId: 用户标识（用于平台侧注册）
  - token: 平台访问令牌（可选，视平台要求）
- 响应体：
  - data: { success: boolean, message?: string }
- 错误码：
  - 400 参数缺失或格式错误
  - 401 未授权（缺少必要 token）
  - 409 已注册或冲突
  - 500 服务器内部错误

请求示例
- POST /api/contests/cf_12345/register
{
  "userId": "user_abc",
  "token": "your_platform_token"
}

响应示例
- 200 OK
{
  "data": { "success": true, "message": "注册成功" }
}

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)

### 观看目标管理 API
- 方法：POST
- 路径：/api/watch-targets
- 请求体：
  - type: 目标类型（如 contest、problem、submission）
  - targetId: 目标唯一标识
  - options: 扩展选项（如提醒阈值、通知渠道）
- 响应体：
  - data: { id, type, targetId, options }
- 错误码：
  - 400 参数校验失败
  - 409 重复目标
  - 500 服务器内部错误

请求示例
- POST /api/watch-targets
{
  "type": "contest",
  "targetId": "cf_12345",
  "options": { "notifyBeforeMinutes": 30 }
}

- 方法：PUT
- 路径：/api/watch-targets/:id
- 路径参数：
  - id: 观看目标 ID
- 请求体：
  - options: 需要更新的选项
- 响应体：
  - data: { id, type, targetId, options }

- 方法：DELETE
- 路径：/api/watch-targets/:id
- 路径参数：
  - id: 观看目标 ID
- 响应体：
  - data: { deleted: boolean }

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)

### 观看目标提交同步 API
- 方法：POST
- 路径：/api/watch-targets/submissions
- 请求体：
  - watchTargetId: 观看目标 ID
  - submissionId: 提交 ID
  - status: 提交状态（如 accepted、wrong_answer）
  - details: 额外详情（如评测时间、内存占用）
- 响应体：
  - data: { synced: boolean, message?: string }
- 错误码：
  - 400 参数缺失或格式错误
  - 404 目标不存在
  - 500 服务器内部错误

请求示例
- POST /api/watch-targets/submissions
{
  "watchTargetId": "wt_001",
  "submissionId": "sub_999",
  "status": "accepted",
  "details": { "timeMs": 120, "memoryKB": 4096 }
}

章节来源
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

### 数据同步与刷新（定时任务）
- 方法：POST
- 路径：/api/cron/refresh
- 请求体（可选）：
  - platforms: 指定平台列表（如 ["atcoder","codeforces"]），不传则全量刷新
- 响应体：
  - data: { refreshedPlatforms: string[], errors: string[] }
- 错误码：
  - 400 参数校验失败
  - 500 服务器内部错误

请求示例
- POST /api/cron/refresh
{
  "platforms": ["codeforces"]
}

响应示例
- 200 OK
{
  "data": {
    "refreshedPlatforms": ["codeforces"],
    "errors": []
  }
}

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)

## 依赖关系分析
- API 路由依赖领域服务（同步、合并、视图、打开竞赛）。
- 领域服务依赖平台注册表以获取具体平台适配器。
- 平台适配器通过 HTTP 客户端访问外部平台 API。
- 缓存层（有界缓存）降低重复请求压力。
- 数据库（Prisma）持久化合并与视图结果。

```mermaid
classDiagram
class ContestsRoute {
+getContests()
+getContestDetail(id)
+registerContest(id, payload)
}
class ContestService {
+sync(platforms)
+merge(rawData)
+view(filter)
+open(id)
}
class PlatformRegistry {
+getAdapter(platform)
}
class Adapter {
+fetchContests()
+fetchContest(id)
+register(userId, token)
}
class HttpClients {
+request(url, options)
}
class BoundedCache {
+get(key)
+set(key, value, ttl)
}
class Database {
+save(data)
+query(filter)
}
ContestsRoute --> ContestService : "调用"
ContestService --> PlatformRegistry : "获取适配器"
PlatformRegistry --> Adapter : "实例化"
Adapter --> HttpClients : "发起请求"
ContestService --> BoundedCache : "读写缓存"
ContestService --> Database : "持久化"
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/openContest.ts](file://src/features/contests/openContest.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/infrastructure/http/client.ts](file://src/infrastructure/http/client.ts)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 性能考量
- 缓存策略
  - 使用有界缓存对高频读操作（竞赛列表、详情）进行缓存，设置合理 TTL 避免过期失效。
  - 针对平台差异化数据，按 platform+filter 维度生成缓存键，提高命中率。
- 速率限制
  - 对外部平台 API 调用实施速率限制，避免触发平台限流或封禁。
- 增量同步
  - 定时任务支持按平台增量刷新，减少不必要的全量拉取。
- 数据库索引
  - 在常用查询字段（platform、startTime、id）建立索引，提升查询性能。
- 并发控制
  - 对同一 key 的并发请求进行去抖与合并，避免重复计算与写竞争。

[本节为通用性能指导，无需特定文件引用]

## 故障排查指南
- 常见错误
  - 400 参数校验失败：检查请求参数是否完整、类型是否正确。
  - 401 未授权：确认平台 token 是否有效且具备注册权限。
  - 404 未找到：核对竞赛 ID 或观看目标 ID 是否存在。
  - 409 冲突：重复注册或重复目标，先查询再操作。
  - 500 服务器内部错误：查看服务端日志，定位网络异常或解析失败。
- 调试步骤
  - 启用详细日志输出，记录请求/响应与中间状态。
  - 检查缓存键生成逻辑与 TTL 设置。
  - 验证平台适配器契约实现是否符合规范。
  - 检查数据库迁移与连接状态。

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 结论
本 API 体系围绕竞赛管理与观看目标展开，通过统一的平台适配器与清晰的职责分层，实现了跨平台数据的聚合、缓存与持久化。结合速率限制与增量同步策略，能够在保证一致性的同时提升系统性能与稳定性。建议在部署时完善监控与告警，持续优化缓存命中率与数据库查询效率。

[本节为总结性内容，无需特定文件引用]

## 附录

### 平台适配器集成方式
- 统一契约
  - 所有平台适配器需实现标准接口（如 fetchContests、fetchContest、register），确保上层调用一致性。
- 注册与发现
  - 通过平台注册表集中管理适配器实例，按 platform 标识动态获取。
- 错误处理
  - 适配器应捕获平台侧异常并转换为统一错误模型，便于上层处理。

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

### 数据模型与存储
- Prisma Schema
  - 定义竞赛、提交、观看目标等实体及关系，确保数据一致性与完整性。
- 缓存键设计
  - 按业务维度拆分键空间，避免碰撞；结合 TTL 与失效策略提升命中率。

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/lib/bounded-cache.ts](file://src/lib/bounded-cache.ts)