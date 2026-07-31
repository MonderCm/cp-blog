# 竞赛管理 API

<cite>
**本文引用的文件**   
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/types.ts](file://src/features/contests/types.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)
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
本文件为“竞赛管理”相关 API 的完整规范，覆盖以下能力：
- 获取竞赛列表（支持分页、过滤与排序）
- 查询竞赛详情
- 竞赛注册桥接（前端扩展到浏览器注册的桥梁）
- 数据同步（定时刷新外部平台竞赛数据）

文档包含 HTTP 方法、URL 模式、请求参数、响应结构与错误处理；并说明竞赛状态管理、时间处理与分页实现细节，以及与外部竞赛平台的同步机制。

## 项目结构
本项目采用 Next.js App Router 的 API Routes 组织接口，结合领域层 features 与平台适配器完成数据获取、合并与缓存。关键路径如下：
- API 路由：src/app/api/contests/route.ts、src/app/api/cron/refresh/route.ts
- 领域逻辑：src/features/contests/*（类型、同步、合并、视图、缓存）
- 平台适配：src/platforms/*（Codeforces、AtCoder、NowCoder 等）
- 注册桥接：src/lib/contest-registration.ts
- 数据模型：prisma/schema.prisma

```mermaid
graph TB
Client["客户端"] --> API["API 路由<br/>/api/contests, /api/cron/refresh"]
API --> View["竞赛视图层<br/>contestView.ts"]
API --> Sync["竞赛同步层<br/>contestSync.ts"]
Sync --> Merge["合并策略<br/>contestMerge.ts"]
Sync --> Cache["缓存层<br/>contestCache.ts"]
Sync --> Adapters["平台适配器<br/>codeforces/atcoder/nowcoder"]
View --> DB["数据库<br/>Prisma Schema"]
Cache --> DB
API --> RegBridge["注册桥接<br/>contest-registration.ts"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/rate.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- 竞赛视图层（contestView.ts）：提供列表查询、详情查询、分页、过滤与排序的统一入口，返回标准化数据结构。
- 竞赛同步层（contestSync.ts）：负责从各平台拉取数据、去重与合并、更新缓存与持久化。
- 合并策略（contestMerge.ts）：定义多源数据的冲突解决与字段映射规则。
- 缓存层（contestCache.ts）：基于内存或本地存储的短期缓存，降低重复请求与平台限流压力。
- 平台适配器（platforms/*）：封装 Codeforces、AtCoder、NowCoder 等平台的数据抓取与解析。
- 注册桥接（lib/contest-registration.ts）：为浏览器扩展提供跨域注册跳转与回调处理。

章节来源
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)

## 架构总览
下图展示一次“获取竞赛列表”的典型调用链：客户端请求 API 路由，路由调用视图层，视图层读取缓存/数据库，必要时触发同步任务，最终返回标准化结果。

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由<br/>/api/contests"
participant V as "视图层<br/>contestView.ts"
participant S as "同步层<br/>contestSync.ts"
participant A as "平台适配器<br/>CF/ATC/NW"
participant D as "数据库<br/>Prisma"
C->>R : GET /api/contests?status=upcoming&limit=20&offset=0
R->>V : listContests(params)
V->>D : 查询缓存/数据库
alt 需要刷新
V->>S : syncContests()
S->>A : 拉取各平台数据
A-->>S : 原始数据
S->>S : 合并与去重
S->>D : 写入最新数据
end
V-->>R : 标准化列表
R-->>C : {data : [], pagination : {...}}
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 详细组件分析

### API：获取竞赛列表
- 方法：GET
- URL：/api/contests
- 查询参数
  - status：枚举，可选值包括 upcoming、running、finished、all（默认 all）
  - limit：整数，每页数量（默认 20，最大受服务端限制）
  - offset：整数，偏移量（默认 0）
  - sort_by：字符串，支持 start_time、end_time、rating_change 等
  - sort_order：asc/desc（默认 desc）
  - platform：字符串，按平台筛选（如 codeforces、atcoder、nowcoder），可选
- 响应体
  - data：数组，元素为标准化竞赛对象
  - pagination：{ total, limit, offset, hasMore }
- 错误码
  - 400：参数校验失败（如 limit 超出范围）
  - 500：内部错误（数据库或平台接口异常）

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/types.ts](file://src/features/contests/types.ts)

### API：查询竞赛详情
- 方法：GET
- URL：/api/contests/:id
- 路径参数
  - id：竞赛唯一标识（平台内 ID 或统一 ID）
- 响应体
  - data：竞赛详情对象（含基本信息、时间、平台、状态、参与方式等）
- 错误码
  - 404：未找到该竞赛
  - 500：内部错误

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/types.ts](file://src/features/contests/types.ts)

### API：竞赛注册桥接
- 方法：GET
- URL：/api/contests/:id/register
- 作用：生成或转发至目标平台的注册链接，供浏览器扩展或前端页面使用
- 响应体
  - redirect_url：目标平台注册页 URL
- 错误码
  - 404：竞赛不存在
  - 500：生成链接失败

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)

### 定时任务：数据同步
- 方法：POST
- URL：/api/cron/refresh
- 鉴权：建议仅允许内部或带密钥访问（由部署环境控制）
- 功能：触发全量或增量同步，拉取各平台最新竞赛数据，执行合并与持久化
- 响应体
  - success：布尔
  - message：简要信息
  - stats：{ synced_platforms[], errors[] }
- 错误码
  - 403：未授权
  - 500：同步过程中出现错误

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)

### 数据模型与状态管理
- 竞赛状态
  - upcoming：即将开始
  - running：进行中
  - finished：已结束
- 时间处理
  - 统一使用 ISO 8601 时间字符串
  - 时区转换在服务端完成，对外暴露 UTC 或本地化时间（依配置）
- 分页实现
  - 基于 offset/limit 的分页，服务端对 limit 设置上限，防止过大查询
  - hasMore 指示是否还有下一页

章节来源
- [src/features/contests/types.ts](file://src/features/contests/types.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

### 与外部平台的同步机制
- 平台适配器
  - Codeforces、AtCoder、NowCoder 各自提供 adapter.ts，负责抓取与解析平台原始数据
- 同步流程
  - 并发拉取多个平台数据
  - 通过 contestMerge.ts 进行字段映射、去重与冲突解决
  - 写入 contestCache.ts 与数据库，保证一致性
- 容错与重试
  - 单个平台失败不影响其他平台同步
  - 可配置重试次数与退避策略

```mermaid
flowchart TD
Start(["开始"]) --> Fetch["并发拉取平台数据"]
Fetch --> Parse["解析与标准化"]
Parse --> Merge{"合并与去重"}
Merge --> Persist["写入缓存与数据库"]
Persist --> Done(["结束"])
Fetch --> |部分失败| HandleErr["记录错误并继续"]
HandleErr --> Merge
```

图表来源
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

章节来源
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)

## 依赖分析
- API 路由依赖视图层与同步层
- 视图层依赖缓存与数据库
- 同步层依赖平台适配器与合并策略
- 注册桥接依赖平台注册能力与路由转发

```mermaid
graph LR
Route["/api/contests"] --> View["contestView.ts"]
Route --> Sync["contestSync.ts"]
View --> Cache["contestCache.ts"]
View --> DB["Prisma Schema"]
Sync --> Merge["contestMerge.ts"]
Sync --> CF["codeforces/adapter.ts"]
Sync --> ATC["atcoder/adapter.ts"]
Sync --> NW["nowcoder/adapter.ts"]
Route --> Reg["contest-registration.ts"]
```

图表来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestMerge.ts](file://src/features/contests/contestMerge.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/contest-registration.ts](file://src/lib/contest-registration.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)

## 性能考虑
- 缓存优先：视图层先查缓存，命中则直接返回，减少数据库与平台请求
- 分页限制：服务端限制最大 limit，避免大结果集导致内存与带宽压力
- 并发拉取：同步层并发请求多个平台，缩短整体耗时
- 增量更新：根据时间戳或版本号进行增量同步，降低不必要的全量刷新
- 超时与重试：对平台接口设置合理超时与指数退避，提高稳定性

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 平台接口限流：检查并发与重试策略，适当增加间隔
  - 数据不一致：核对合并策略与去重键，确保平台 ID 映射正确
  - 分页异常：确认 offset/limit 计算与总数统计
  - 注册链接无效：检查目标平台注册页变更与桥接逻辑
- 定位步骤
  - 查看 /api/cron/refresh 的 stats.errors，定位失败平台
  - 检查缓存层命中率与过期策略
  - 验证 Prisma Schema 与数据迁移是否一致

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/contests/contestCache.ts](file://src/features/contests/contestCache.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 结论
本 API 文档覆盖了竞赛列表、详情、注册桥接与数据同步的核心能力，明确了请求与响应规范、错误处理与状态管理。通过分层设计与平台适配器，系统具备良好的可扩展性与稳定性。建议在生产环境中启用鉴权、限流与监控，以保障服务可靠性。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 平台能力矩阵：参见 platforms/capabilityMatrix.ts（若存在）
- 类型定义：参见 src/features/contests/types.ts
- 数据库模型：参见 prisma/schema.prisma

[本节为补充信息，不直接分析具体文件]