# 系统管理 API

<cite>
**本文引用的文件**   
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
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
本文件为系统管理相关 API 的完整规范，覆盖空间管理、壁纸信息获取、定时任务执行等能力，并补充系统状态监控、资源管理与性能优化实现细节，以及后台任务与调度机制说明。API 基于 Next.js App Router 的路由处理器实现，统一通过 HTTP 方法、URL 模式、请求参数与响应数据描述接口契约；错误处理遵循统一的业务错误码与 HTTP 状态码约定。

## 项目结构
系统管理 API 位于 src/app/api 目录下，采用按功能域划分的目录组织方式：
- spaces：空间管理（创建、查询、更新、删除）
- wallpaper-info：壁纸元信息与可用列表
- cron/refresh：定时刷新任务的触发与状态查询
- debug：调试与诊断端点
- watch-targets：关注目标及其提交记录

```mermaid
graph TB
subgraph "API 路由层"
A["spaces/route.ts"]
B["wallpaper-info/route.ts"]
C["cron/refresh/route.ts"]
D["debug/route.ts"]
E["watch-targets/route.ts"]
F["watch-targets/submissions/route.ts"]
end
subgraph "基础设施与工具"
G["runtime.ts"]
H["request-security.ts"]
I["database-availability.ts"]
J["rate-limit.ts"]
K["storage.ts"]
L["schema.prisma"]
end
A --> H
A --> I
A --> K
B --> K
C --> G
C --> I
D --> G
E --> I
F --> I
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- 空间管理（Spaces）
  - 职责：提供空间的增删改查能力，支持权限校验与限流保护。
  - 关键能力：创建空间、列出空间、获取空间详情、更新空间配置、删除空间。
  - 典型约束：名称唯一性、字段校验、访问控制。
- 壁纸信息（Wallpaper Info）
  - 职责：返回可用壁纸清单及选中壁纸的元信息。
  - 关键能力：获取壁纸列表、获取当前壁纸详情、设置默认壁纸（可选）。
  - 典型约束：路径合法性、大小限制、类型白名单。
- 定时任务（Cron Refresh）
  - 职责：触发或查询后台刷新任务的状态与结果。
  - 关键能力：触发刷新、查询任务状态、获取最近执行日志摘要。
  - 典型约束：防抖与并发控制、幂等性、超时与重试策略。
- 调试与诊断（Debug）
  - 职责：暴露系统健康检查、运行时指标、数据库可用性探测。
  - 关键能力：健康检查、内存/CPU 概览、数据库连接状态、限流状态。
- 关注目标（Watch Targets）
  - 职责：管理被关注的目标实体及其提交记录。
  - 关键能力：新增/移除关注目标、分页查询、增量同步提交记录。

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

## 架构总览
系统管理 API 采用分层设计：HTTP 路由层负责协议解析、鉴权与限流；领域服务层封装业务逻辑；基础设施层提供数据库、存储与运行时能力。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "API 路由处理器"
participant Security as "安全与限流"
participant Runtime as "运行时与诊断"
participant DB as "数据库/存储"
Client->>Route : "HTTP 请求"
Route->>Security : "鉴权/限流"
alt 鉴权失败或超限
Security-->>Client : "401/403/429"
else 鉴权通过
Route->>Runtime : "读取上下文/指标"
Route->>DB : "执行业务操作"
DB-->>Route : "结果/错误"
Route-->>Client : "标准响应"
end
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

## 详细组件分析

### 空间管理 API（/api/spaces）
- 方法：GET / POST / PUT / DELETE
- URL 模式：
  - GET /api/spaces：分页列出空间
  - POST /api/spaces：创建空间
  - GET /api/spaces/:id：获取空间详情
  - PUT /api/spaces/:id：更新空间配置
  - DELETE /api/spaces/:id：删除空间
- 请求参数：
  - 查询参数：page、pageSize、keyword（用于列表过滤）
  - 请求体：name、description、ownerId、settings（JSON）
- 响应数据：
  - 列表：{ items: Space[], total, page, pageSize }
  - 详情/更新/创建：Space 对象
  - 删除：{ success: boolean }
- 错误处理：
  - 400 参数校验失败
  - 401/403 未授权/无权限
  - 404 空间不存在
  - 409 名称冲突
  - 500 内部错误

```mermaid
flowchart TD
Start(["进入 /api/spaces"]) --> Method{"HTTP 方法"}
Method --> |POST| Create["校验输入 -> 创建空间 -> 返回 201"]
Method --> |GET| List["分页查询 -> 返回 200"]
Method --> |PUT| Update["校验ID与输入 -> 更新 -> 返回 200"]
Method --> |DELETE| Remove["校验ID与权限 -> 删除 -> 返回 204"]
Create --> End(["结束"])
List --> End
Update --> End
Remove --> End
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)

### 壁纸信息 API（/api/wallpaper-info）
- 方法：GET / POST（可选）
- URL 模式：
  - GET /api/wallpaper-info：获取壁纸列表与当前选择
  - POST /api/wallpaper-info：设置默认壁纸（可选）
- 请求参数：
  - GET：无
  - POST：{ id: string }
- 响应数据：
  - { wallpapers: WallpaperMeta[], current: WallpaperMeta }
- 错误处理：
  - 400 参数非法
  - 404 壁纸不存在
  - 500 读取失败

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "wallpaper-info 路由"
participant Storage as "存储层"
Client->>Route : "GET /api/wallpaper-info"
Route->>Storage : "读取壁纸元数据"
Storage-->>Route : "壁纸列表与当前项"
Route-->>Client : "200 成功响应"
```

图表来源
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

章节来源
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

### 定时任务刷新 API（/api/cron/refresh）
- 方法：POST / GET
- URL 模式：
  - POST /api/cron/refresh：触发一次刷新任务
  - GET /api/cron/refresh：查询任务状态与最近执行摘要
- 请求参数：
  - POST：{ scope?: "all" | "partial", force?: boolean }
  - GET：无
- 响应数据：
  - POST：{ taskId: string, status: "queued" | "running" | "done" | "failed" }
  - GET：{ lastRun: { status, startedAt, finishedAt }, queueSize, runningTasks }
- 错误处理：
  - 400 参数非法
  - 409 任务已在运行（可配置是否允许并行）
  - 500 执行异常

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Route as "cron/refresh 路由"
participant Scheduler as "调度器"
participant DB as "数据库"
Client->>Route : "POST /api/cron/refresh"
Route->>Scheduler : "入队任务"
Scheduler->>DB : "持久化任务状态"
Scheduler-->>Route : "返回任务ID与状态"
Route-->>Client : "202/200 响应"
```

图表来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)

### 调试与诊断 API（/api/debug）
- 方法：GET
- URL 模式：/api/debug
- 请求参数：无
- 响应数据：
  - { uptime, memoryUsage, cpuLoad, dbHealthy, rateLimitStatus }
- 错误处理：
  - 500 诊断信息收集失败

章节来源
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

### 关注目标与提交记录 API（/api/watch-targets）
- 方法：GET / POST / DELETE
- URL 模式：
  - GET /api/watch-targets：分页查询关注目标
  - POST /api/watch-targets：新增关注目标
  - DELETE /api/watch-targets/:id：移除关注目标
  - GET /api/watch-targets/:id/submissions：分页查询提交记录
- 请求参数：
  - 列表：page、pageSize、filter（平台、时间范围）
  - 新增：targetType、targetId、platform、options
- 响应数据：
  - 列表：{ items: WatchTarget[], total, page, pageSize }
  - 提交记录：{ items: Submission[], total, page, pageSize }
- 错误处理：
  - 400 参数非法
  - 404 目标不存在
  - 409 重复关注
  - 500 内部错误

章节来源
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)

## 依赖关系分析
- 路由层依赖：
  - request-security：鉴权、签名校验、IP 白名单
  - runtime：进程指标、环境变量、运行时上下文
  - database-availability：数据库连通性检测
  - rate-limit：请求频率限制
  - storage：本地/云存储读写
- 数据模型：
  - prisma/schema.prisma：定义空间、壁纸元数据、任务状态、关注目标等实体

```mermaid
graph LR
Spaces["spaces/route.ts"] --> Security["request-security.ts"]
Spaces --> DBAvail["database-availability.ts"]
Spaces --> RateLimit["rate-limit.ts"]
Spaces --> Storage["storage.ts"]
Wallpaper["wallpaper-info/route.ts"] --> Storage
Cron["cron/refresh/route.ts"] --> Runtime["runtime.ts"]
Cron --> DBAvail
Debug["debug/route.ts"] --> Runtime
Debug --> DBAvail
Debug --> RateLimit
WatchTargets["watch-targets/route.ts"] --> DBAvail
Submissions["watch-targets/submissions/route.ts"] --> DBAvail
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/wallpaper-info/route.ts](file://src/app/api/wallpaper-info/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/watch-targets/route.ts](file://src/app/api/watch-targets/route.ts)
- [src/app/api/watch-targets/submissions/route.ts](file://src/app/api/watch-targets/submissions/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

## 性能考虑
- 缓存策略
  - 列表接口建议启用 ETag/Last-Modified 与浏览器缓存
  - 高频只读数据（如壁纸列表）使用内存缓存或边缘缓存
- 数据库优化
  - 分页查询避免深分页，使用游标或键集分页
  - 索引优化：按常用过滤字段建立复合索引
- 限流与背压
  - 对写接口实施细粒度限流，防止雪崩
  - 长耗时任务异步化，返回任务 ID 供轮询
- 资源管理
  - 大文件上传分块与断点续传
  - 定期清理临时文件与过期缓存

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题定位
  - 鉴权失败：检查签名、Token、IP 白名单与权限策略
  - 数据库不可用：查看健康检查与连接池状态
  - 限流触发：确认速率限制阈值与窗口配置
  - 任务卡住：检查队列长度、运行中任务与错误日志
- 诊断步骤
  - 调用 /api/debug 获取运行时与数据库状态
  - 查看任务队列与最近执行摘要
  - 检查存储空间与磁盘使用率
- 恢复建议
  - 重启任务调度器或清理死锁
  - 扩容数据库连接池与缓存容量
  - 调整限流阈值与重试退避策略

章节来源
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/runtime.ts](file://src/lib/runtime.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 结论
本系统管理 API 以清晰的模块划分与稳定的契约定义，支撑空间管理、壁纸信息、定时任务与关注目标等核心能力。通过统一的安全与限流机制、完善的诊断与健康检查，以及合理的缓存与异步化策略，系统在可用性、可扩展性与性能方面具备良好基础。建议在后续迭代中持续完善监控告警、审计日志与灰度发布能力。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 错误码约定
  - 400：参数校验失败
  - 401：未认证
  - 403：无权限
  - 404：资源不存在
  - 409：冲突（重复/占用）
  - 429：请求过多
  - 500：内部错误
- 通用响应结构
  - 成功：{ code: number, message: string, data: any }
  - 失败：{ code: number, message: string, details?: any }
- 分页参数
  - page：页码（从 1 开始）
  - pageSize：每页条数（默认值与上限需明确）

[本节为通用约定，不直接分析具体文件]