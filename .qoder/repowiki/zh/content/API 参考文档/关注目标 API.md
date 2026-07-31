# 关注目标 API

<cite>
**本文引用的文件**
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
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
10. [附录：API 规范](#附录api-规范)

## 简介
本文件面向“关注目标”相关 API，覆盖以下能力：
- 关注目标的增删改查与订阅管理
- 提交监控与数据追踪（拉取、去重、聚合）
- 通知机制与实时更新（事件驱动与轮询）
- 多平台数据聚合与去重策略（AtCoder、Codeforces、Nowcoder 等）

该文档以 HTTP API 为核心，结合后端路由、领域模型、平台适配与缓存层，给出完整的请求/响应规范、错误处理与实现细节。

## 项目结构
与“关注目标”相关的 API 位于 Next.js App Router 的 API 路由中，并通过 Prisma 访问数据库；平台数据通过适配器拉取并统一为领域模型；提交同步与缓存用于聚合与去重。

```mermaid
graph TB
Client["客户端"] --> API["Next.js API 路由<br/>watch-targets/*"]
API --> DB["Prisma/SQLite"]
API --> Sync["提交同步服务<br/>submissionSync"]
Sync --> Cache["提交缓存<br/>submissionCache"]
Sync --> Platforms["平台适配器注册表<br/>platforms/registry"]
Platforms --> AC["AtCoder 适配器"]
Platforms --> CF["Codeforces 适配器"]
Platforms --> NC["Nowcoder 适配器"]
```

图表来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- API 路由层
  - watch-targets: 关注目标 CRUD、订阅开关、批量操作
  - watch-targets/submissions: 针对关注目标的提交拉取、增量更新、统计查询
- 数据持久化
  - Prisma Schema 定义关注目标、提交记录、索引与约束
  - Prisma Client 初始化与连接池配置
- 平台适配与聚合
  - 平台契约与注册表，统一拉取接口
  - 提交同步器负责拉取、去重、合并、落库
- 缓存与统计
  - 提交缓存用于热点数据加速与限流保护
  - 统计模块提供聚合指标（如最近提交数、成功率）

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)

## 架构总览
下图展示一次“提交监控”请求从 API 到平台拉取、去重合并、落库与返回的完整流程。

```mermaid
sequenceDiagram
participant C as "客户端"
participant A as "API 路由<br/>watch-targets/submissions"
participant S as "提交同步服务<br/>submissionSync"
participant R as "平台注册表<br/>platforms/registry"
participant P as "平台适配器"
participant D as "数据库<br/>Prisma"
participant K as "缓存<br/>submissionCache"
C->>A : "POST /api/watch-targets/submissions?targetId=..."
A->>S : "调度拉取任务(按目标)"
S->>R : "根据平台获取适配器"
R-->>S : "返回适配器实例"
S->>P : "调用平台接口拉取提交"
P-->>S : "原始提交列表"
S->>K : "读取去重键集合"
K-->>S : "已存在提交ID集合"
S->>D : "过滤后写入新提交"
D-->>S : "写入结果"
S-->>A : "聚合统计与变更摘要"
A-->>C : "200 OK + {新增, 更新, 统计}"
```

图表来源
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)

## 详细组件分析

### 关注目标管理 API（/api/watch-targets）
- 功能范围
  - 创建/更新/删除关注目标
  - 查询目标列表与详情
  - 订阅/取消订阅（开启或关闭对某目标的监控）
  - 批量操作（可选）
- 典型端点与方法
  - GET /api/watch-targets：分页查询目标列表（支持按平台、状态筛选）
  - POST /api/watch-targets：创建目标（平台、用户名/ID、标签、订阅开关）
  - GET /api/watch-targets/:id：获取目标详情（含订阅状态、最近更新时间）
  - PUT /api/watch-targets/:id：更新目标（修改平台、用户名、标签、订阅开关）
  - DELETE /api/watch-targets/:id：删除目标（级联清理关联提交快照）
  - PATCH /api/watch-targets/:id/subscribe：切换订阅开关
- 请求参数
  - 路径参数：id（目标标识）
  - 查询参数：page、pageSize、platform、status、keyword
  - 请求体字段：platform、userId、username、tags、enabled（布尔）
- 响应数据
  - 列表：{ items[], pagination }
  - 详情：{ id, platform, userId, username, tags, enabled, createdAt, updatedAt, lastRefreshedAt }
  - 订阅切换：{ id, enabled }
- 错误处理
  - 400：参数校验失败（平台不支持、用户名为空）
  - 404：目标不存在
  - 409：重复目标（同平台+同一用户）
  - 500：内部错误（数据库异常、平台接口超时）

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

### 提交监控与数据追踪 API（/api/watch-targets/submissions）
- 功能范围
  - 触发指定目标的提交拉取
  - 增量更新与去重
  - 返回新增/更新计数与简要统计
- 典型端点与方法
  - POST /api/watch-targets/submissions：触发拉取（可带 targetId 或 all）
  - GET /api/watch-targets/submissions?targetId=...：查询目标提交历史（分页、排序、过滤）
  - GET /api/watch-targets/submissions/stats?targetId=...：获取统计概览（总数、成功率、最近活跃时间）
- 请求参数
  - targetId：目标 ID（必填）
  - page、pageSize：分页
  - sort：按时间倒序/正序
  - filter：平台、结果类型（AC/WA/TLE 等）
- 响应数据
  - 拉取结果：{ added, updated, total, errors[] }
  - 列表：{ items[], pagination }
  - 统计：{ totalCount, acCount, successRate, latestAt }
- 错误处理
  - 400：缺少 targetId、非法分页参数
  - 404：目标不存在或未启用订阅
  - 429：频率限制
  - 500：平台接口错误或数据库异常

章节来源
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)

### 数据模型与持久化
- 关注目标实体
  - 字段：id、platform、userId、username、tags、enabled、createdAt、updatedAt、lastRefreshedAt
  - 唯一约束：platform + userId
- 提交记录实体
  - 字段：id、targetId、platform、problemId、result、timestamp、url、rawSnapshot
  - 索引：targetId、timestamp、result
- 关系
  - 一个目标对应多条提交记录
  - 提交记录包含原始快照以便审计与回溯

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

### 平台适配与多平台聚合
- 平台契约
  - 统一接口：拉取用户提交历史、解析为领域模型 Submission
- 注册表
  - 按平台名称映射到具体适配器（AtCoder、Codeforces、Nowcoder）
- 聚合策略
  - 统一 Submission 结构，屏蔽平台差异
  - 去重键：platform + problemId + timestamp（或平台特定唯一键）
  - 合并规则：保留最新结果，必要时合并 rawSnapshot

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)

### 提交同步与缓存
- 同步流程
  - 根据目标获取平台适配器
  - 拉取并提交至去重检查
  - 写入数据库并更新统计
- 缓存策略
  - 使用本地缓存存储已处理提交 ID 集合
  - 控制并发与重试，避免重复拉取
- 统计计算
  - 基于最近窗口计算成功率、活跃趋势

章节来源
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)

### 安全与限流
- 请求安全
  - 鉴权中间件（可选）
  - 输入校验与参数白名单
- 频率限制
  - 基于 IP/用户维度限流，防止滥用
- 错误输出
  - 标准化错误码与消息，便于前端处理

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 依赖关系分析
```mermaid
graph LR
RT["API 路由<br/>watch-targets/*"] --> PR["Prisma Client"]
RT --> SS["提交同步服务"]
SS --> REG["平台注册表"]
REG --> AD1["AtCoder 适配器"]
REG --> AD2["Codeforces 适配器"]
REG --> AD3["Nowcoder 适配器"]
SS --> CACHE["提交缓存"]
SS --> DB["数据库"]
```

图表来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/registry.ts](file://src/platforms/registry.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 性能考量
- 数据库
  - 合理索引（targetId、timestamp、result）提升查询效率
  - 批量写入减少事务开销
- 缓存
  - 使用内存缓存降低重复拉取与去重成本
  - 设置过期与容量上限，避免内存膨胀
- 平台接口
  - 限流与重试退避，避免被平台封禁
  - 并行拉取不同平台，但限制并发度
- 分页与排序
  - 默认按时间倒序，避免全表扫描

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 平台接口超时：检查网络与平台可用性，增加重试与超时配置
  - 去重冲突：确认去重键是否一致（platform + problemId + timestamp）
  - 权限不足：检查鉴权中间件与用户角色
  - 频率限制：降低请求频率或提高配额
- 定位方法
  - 查看日志中的错误码与堆栈
  - 检查数据库约束与索引命中
  - 验证平台适配器返回结构与契约一致性

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 结论
本 API 围绕“关注目标”的订阅管理与提交监控，提供了清晰的 HTTP 接口、稳定的数据模型与可扩展的平台适配体系。通过缓存与去重策略保障性能与一致性，配合限流与安全机制确保系统稳定运行。建议在生产环境完善鉴权与审计日志，并持续优化平台适配器的健壮性。

[本节为总结，不直接分析具体文件]

## 附录：API 规范

### 关注目标管理
- GET /api/watch-targets
  - 查询参数：page、pageSize、platform、status、keyword
  - 响应：{ items[], pagination }
- POST /api/watch-targets
  - 请求体：{ platform, userId, username, tags[], enabled }
  - 响应：{ id, platform, userId, username, tags, enabled, createdAt, updatedAt }
- GET /api/watch-targets/:id
  - 响应：目标详情对象
- PUT /api/watch-targets/:id
  - 请求体：部分字段更新
  - 响应：更新后的目标对象
- DELETE /api/watch-targets/:id
  - 响应：{ success: true }
- PATCH /api/watch-targets/:id/subscribe
  - 请求体：{ enabled }
  - 响应：{ id, enabled }

### 提交监控与数据追踪
- POST /api/watch-targets/submissions
  - 查询参数：targetId（必填）或 all（全部目标）
  - 响应：{ added, updated, total, errors[] }
- GET /api/watch-targets/submissions
  - 查询参数：targetId、page、pageSize、sort、filter
  - 响应：{ items[], pagination }
- GET /api/watch-targets/submissions/stats
  - 查询参数：targetId
  - 响应：{ totalCount, acCount, successRate, latestAt }

### 错误码与消息
- 400：参数校验失败
- 404：资源不存在
- 409：重复目标
- 429：频率限制
- 500：内部错误

[本节为规范汇总，不直接分析具体文件]