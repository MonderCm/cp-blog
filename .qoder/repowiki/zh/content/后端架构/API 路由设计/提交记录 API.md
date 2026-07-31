# 提交记录 API

<cite>
**本文引用的文件**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向“提交记录”相关 API 端点，提供完整的接口说明与使用指南。内容覆盖：
- 查询、过滤、统计与分析能力
- HTTP 方法、URL 路径、请求参数、响应结构与错误码
- 分页、排序与筛选机制
- 前端数据绑定方式与示例

该 API 基于 Next.js App Router 的 Serverless Route 实现，数据持久化通过 Prisma + SQLite，业务逻辑位于 features/submissions 模块中，领域模型定义在 domain/submission.ts。

## 项目结构
与提交记录相关的代码主要分布在以下位置：
- API 路由：src/app/api/submissions/route.ts
- 前端 Hook 与缓存：src/features/submissions/useSubmissions.ts、submissionCache.ts
- 同步与聚合：submissionSync.ts、submissionStats.ts
- 领域模型：domain/submission.ts
- 数据库客户端与 Schema：lib/prisma.ts、prisma/schema.prisma

```mermaid
graph TB
FE["前端页面/组件"] --> Hook["useSubmissions<br/>React Query Hook"]
Hook --> Cache["submissionCache<br/>本地缓存/去重"]
Hook --> API["/api/submissions<br/>Next.js Route"]
API --> Sync["submissionSync<br/>平台同步/拉取"]
API --> Stats["submissionStats<br/>统计/聚合"]
API --> DB["Prisma Client<br/>SQLite"]
DB --> Schema["schema.prisma<br/>提交记录表结构"]
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- API 路由层：处理 HTTP 请求、解析查询参数、鉴权与限流、调用服务层并返回统一响应格式。
- 同步层：对接外部平台（如 Codeforces、AtCoder、Nowcoder），增量拉取并提交记录到本地数据库。
- 统计层：对提交记录进行聚合计算，如通过率、最近提交趋势、按题目/平台的分布等。
- 缓存层：在前端侧对请求结果进行缓存与去重，减少重复网络请求。
- 领域模型：定义提交记录的字段、枚举值与约束，确保前后端数据结构一致。

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)

## 架构总览
提交记录 API 的整体交互流程如下：
- 前端通过 React Query Hook 发起请求，优先命中本地缓存；未命中则调用 /api/submissions。
- API 路由校验参数后，按需触发同步或统计逻辑，最终从数据库读取数据并返回。
- 统计与同步逻辑可组合使用，支持按用户、平台、时间范围、题目 ID、状态等多维度筛选。

```mermaid
sequenceDiagram
participant FE as "前端"
participant Hook as "useSubmissions"
participant API as "/api/submissions"
participant Sync as "submissionSync"
participant Stats as "submissionStats"
participant DB as "Prisma/SQLite"
FE->>Hook : 获取提交记录(参数)
Hook-->>FE : 命中缓存则直接返回
Hook->>API : GET /api/submissions?params
API->>API : 参数校验/鉴权/限流
API->>Sync : 可选：增量同步最新提交
API->>DB : 查询提交记录(分页/排序/筛选)
API->>Stats : 可选：统计聚合
Stats-->>API : 统计数据
API-->>Hook : 返回{data, pagination}
Hook-->>FE : 更新缓存并渲染
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 详细组件分析

### API 端点：/api/submissions
- HTTP 方法与路径
  - GET /api/submissions
- 功能
  - 查询提交记录列表，支持分页、排序、多条件筛选
  - 可选统计聚合（如通过率、最近 N 条趋势）
- 请求参数（Query）
  - user_id: 用户标识（必填，用于限定数据范围）
  - platform: 平台名称（可选，如 codeforces/atcoder/nowcoder）
  - problem_id: 题目 ID（可选）
  - status: 提交状态（可选，如 AC/WA/TLE/RE/PRE 等）
  - time_from/time_to: 时间范围（可选，ISO 8601）
  - page/page_size: 分页（默认 page=1, page_size=20）
  - sort_by/sort_order: 排序字段与顺序（默认 sort_by=submitted_at, sort_order=desc）
  - include_stats: 是否包含统计信息（可选，true/false）
- 响应数据（JSON）
  - data: 提交记录数组
    - id: 记录唯一标识
    - user_id: 用户标识
    - platform: 平台名称
    - problem_id: 题目 ID
    - title: 题目标题
    - status: 提交状态
    - submitted_at: 提交时间
    - memory_usage/cpu_time: 资源消耗（可选）
    - language: 编程语言（可选）
  - pagination: 分页元数据
    - total: 总数
    - page: 当前页
    - page_size: 每页大小
    - has_next/has_prev: 是否有下一页/上一页
  - stats: 统计信息（当 include_stats=true）
    - pass_rate: 通过率
    - recent_trend: 最近 N 条的趋势数组（时间戳+状态）
    - by_platform/by_status: 按平台/状态的计数
- 错误码
  - 400: 参数校验失败（缺失 user_id、非法分页/排序参数）
  - 401: 未授权（缺少必要鉴权头或 token 无效）
  - 404: 无匹配数据（user_id 不存在或无提交记录）
  - 429: 请求频率限制
  - 500: 服务器内部错误（数据库异常、第三方平台同步失败）
- 请求示例
  - GET /api/submissions?user_id=u1&platform=codeforces&page=1&page_size=20&sort_by=submitted_at&sort_order=desc&include_stats=true
- 响应示例
  - {
      "data": [...],
      "pagination": {"total": 120, "page": 1, "page_size": 20, "has_next": true, "has_prev": false},
      "stats": {"pass_rate": 0.75, "recent_trend": [...], "by_platform": {...}}
    }

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)

### 前端 Hook：useSubmissions
- 职责
  - 封装 React Query 的 useQuery，自动处理缓存、重试、加载态与错误态
  - 将 API 响应映射为组件可用的数据结构
- 关键行为
  - 首次请求：若缓存未命中，调用 /api/submissions
  - 参数变更：自动重新请求并更新缓存
  - 错误处理：捕获网络与业务错误，暴露给组件
- 使用示例（概念）
  - const { data, isLoading, error } = useSubmissions({ user_id, platform, ... })
  - 组件内直接使用 data.data、data.pagination、data.stats

章节来源
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)

### 缓存层：submissionCache
- 职责
  - 对提交记录查询结果进行本地缓存（内存/IndexedDB）
  - 提供去重与过期策略，减少重复请求
- 关键行为
  - 以查询参数为键生成缓存条目
  - 支持 TTL（生存时间）与手动失效
- 适用场景
  - 列表页频繁切换筛选条件时，避免重复网络请求

章节来源
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)

### 同步层：submissionSync
- 职责
  - 增量拉取各平台的提交记录，合并至本地数据库
  - 处理冲突与幂等性，保证数据一致性
- 关键行为
  - 根据 last_sync_at 增量拉取
  - 批量写入与事务控制
- 触发时机
  - API 路由中按需调用（如首次访问或强制刷新）

章节来源
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

### 统计层：submissionStats
- 职责
  - 计算通过率、趋势、分布等统计指标
  - 支持按时间窗口、平台、状态分组
- 关键行为
  - 基于数据库聚合查询或内存计算
  - 结果缓存以提升性能

章节来源
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)

### 领域模型：domain/submission
- 职责
  - 定义提交记录的字段、枚举值与约束
  - 作为前后端数据契约
- 关键字段
  - id、user_id、platform、problem_id、title、status、submitted_at、memory_usage、cpu_time、language

章节来源
- [src/domain/submission.ts](file://src/domain/submission.ts)

### 数据库与 Schema
- 职责
  - 定义提交记录表结构及索引
  - 提供 Prisma Client 连接配置
- 关键字段
  - 主键、外键、时间戳、状态枚举、平台标识、题目标识
- 索引建议
  - 按 user_id、platform、problem_id、submitted_at 建立复合索引以提升查询性能

章节来源
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 依赖分析
```mermaid
graph LR
API["/api/submissions"] --> Sync["submissionSync"]
API --> Stats["submissionStats"]
API --> DB["Prisma Client"]
Hook["useSubmissions"] --> API
Hook --> Cache["submissionCache"]
Sync --> DB
Stats --> DB
```

图表来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 性能考虑
- 分页与排序
  - 使用游标或基于时间的分页避免深翻页性能问题
  - 合理设置 page_size（建议 20~50）
- 索引优化
  - 为高频查询字段（user_id、platform、problem_id、submitted_at）建立索引
- 缓存策略
  - 前端缓存 TTL 设置为 1~5 分钟，后端统计结果可更长
- 增量同步
  - 仅拉取自 last_sync_at 之后的数据，减少带宽与 CPU 开销
- 并发控制
  - 对第三方平台 API 调用实施限流与重试退避

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 参数校验失败：检查 user_id、分页与排序参数是否符合规范
  - 无数据返回：确认用户是否存在且已同步提交记录
  - 同步失败：检查第三方平台 API 可用性、认证凭据与速率限制
  - 统计不准确：确认时间范围与筛选条件是否正确
- 调试建议
  - 启用详细日志输出，记录请求参数与响应体
  - 使用数据库查询计划分析慢查询
  - 前端开启 React Query 的 devtools 观察缓存与请求

章节来源
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

## 结论
本 API 提供了完整、可扩展的提交记录查询、过滤、统计与分析能力。通过分层架构与缓存策略，兼顾了性能与可维护性。前端可通过 useSubmissions Hook 轻松集成，快速构建丰富的数据分析界面。

[本节为总结，不直接分析具体文件]

## 附录
- 数据绑定方式
  - 使用 useSubmissions Hook 获取数据，直接绑定到表格、图表与卡片组件
  - 分页控件绑定 page/page_size，筛选控件绑定 platform/problem_id/status/time_from/time_to
  - 统计面板绑定 stats.pass_rate/stats.recent_trend/stats.by_platform
- 扩展建议
  - 增加导出功能（CSV/Excel）
  - 支持更多排序字段与自定义筛选
  - 引入实时推送（WebSocket）更新最新提交

[本节为补充说明，不直接分析具体文件]