# 系统管理 API

<cite>
**本文档引用的文件**
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)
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
本文件为系统管理相关 API 端点的权威文档，覆盖以下能力：
- 存储空间管理：查询与清理上传目录占用、统计与回收策略
- 定时任务刷新：触发或查看数据同步/刷新状态（如竞赛、评分等）
- 文件上传：头像上传的安全校验、大小限制、格式检查与存储路径规范
- 调试工具：诊断接口可用性、数据库连接、缓存状态等

所有端点均基于 Next.js App Router 的 API Route 实现，请求通过统一的鉴权与安全中间件处理，响应遵循一致的 JSON 结构与错误码约定。

## 项目结构
系统管理 API 位于 src/app/api 下，采用按功能域划分的目录组织方式：
- spaces：存储空间管理
- cron/refresh：定时任务刷新
- upload-avatar：头像上传
- debug：调试工具

```mermaid
graph TB
subgraph "API 路由"
A["/api/spaces"] --> B["spaces/route.ts"]
C["/api/cron/refresh"] --> D["cron/refresh/route.ts"]
E["/api/upload-avatar"] --> F["upload-avatar/route.ts"]
G["/api/debug"] --> H["debug/route.ts"]
end
subgraph "共享库"
I["storage.ts"]
J["request-security.ts"]
K["validation.ts"]
L["content-length.ts"]
end
B --> I
F --> I
F --> J
F --> K
F --> L
C --> J
G --> J
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 核心组件
- 存储空间管理（/api/spaces）
  - 方法：GET
  - 用途：获取上传目录占用统计、可回收项列表、建议清理策略
  - 参数：无（可选查询参数用于过滤类型或时间范围）
  - 响应：包含目录大小、文件数量、最近修改时间、可回收项清单
  - 错误码：401（未授权）、500（内部错误）

- 定时任务刷新（/api/cron/refresh）
  - 方法：POST
  - 用途：触发一次数据刷新（如竞赛、评分、提交记录等）
  - 参数：JSON Body，包含任务类型、是否强制刷新、并发数等
  - 响应：任务 ID、状态、预计完成时间
  - 错误码：400（参数非法）、401（未授权）、429（限流）、500（内部错误）

- 文件上传（/api/upload-avatar）
  - 方法：POST
  - 用途：上传用户头像到指定目录
  - 参数：multipart/form-data，字段名 avatar；支持 JPEG/PNG/GIF/WebP
  - 安全验证：MIME 校验、扩展名校验、文件大小限制、内容扫描（防恶意文件）
  - 响应：返回存储路径、缩略图生成结果、访问 URL
  - 错误码：400（参数/格式错误）、413（过大）、401（未授权）、500（内部错误）

- 调试工具（/api/debug）
  - 方法：GET/POST
  - 用途：查看系统健康、数据库连通性、缓存命中率、磁盘空间等
  - 参数：GET 无；POST 可传入操作指令（如“ping”、“reset-cache”）
  - 响应：键值对形式的诊断信息
  - 错误码：401（未授权）、500（内部错误）

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)

## 架构总览
下图展示了各 API 路由与其依赖的共享库之间的交互关系，以及典型的数据流向。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant Spaces as "/api/spaces"
participant Storage as "storage.ts"
participant Security as "request-security.ts"
Client->>Spaces : GET /api/spaces
Spaces->>Security : 校验权限
Security-->>Spaces : 通过/拒绝
alt 通过
Spaces->>Storage : 读取目录统计
Storage-->>Spaces : 统计数据
Spaces-->>Client : 200 JSON
else 拒绝
Spaces-->>Client : 401 未授权
end
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

## 详细组件分析

### 存储空间管理（/api/spaces）
- 功能说明
  - 提供上传目录的空间使用统计、可回收项识别与建议清理策略
  - 支持按类型（如 avatars、cache）和时间范围筛选
- 请求示例
  - GET /api/spaces?type=avatars&older_than=2024-01-01
- 响应示例
  - { "total_bytes": 1234567, "file_count": 100, "recyclable": [{ "path": "...", "size": 1234 }], "suggestions": ["清理过期头像", "压缩大文件"] }
- 错误码
  - 401：未授权访问
  - 500：服务器内部错误（如目录不可读）

章节来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

### 定时任务刷新（/api/cron/refresh）
- 功能说明
  - 触发一次数据刷新任务，支持指定任务类型与并发控制
  - 返回任务 ID 与状态，便于后续查询进度
- 请求示例
  - POST /api/cron/refresh
  - Body: { "task": "contests", "force": true, "concurrency": 3 }
- 响应示例
  - { "job_id": "abc123", "status": "running", "estimated_finish": "2024-01-01T12:00:00Z" }
- 错误码
  - 400：参数缺失或非法
  - 401：未授权
  - 429：限流保护
  - 500：内部错误

章节来源
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 文件上传（/api/upload-avatar）
- 功能说明
  - 接收 multipart/form-data 的头像文件，进行安全校验后保存到指定目录
  - 支持生成缩略图与访问 URL
- 安全验证流程
```mermaid
flowchart TD
Start(["开始"]) --> CheckAuth["校验权限"]
CheckAuth --> |失败| Err401["返回 401"]
CheckAuth --> |成功| ParseForm["解析表单"]
ParseForm --> HasAvatar{"存在 avatar 字段?"}
HasAvatar --> |否| Err400a["返回 400 缺少字段"]
HasAvatar --> |是| ValidateSize["校验大小限制"]
ValidateSize --> |超限| Err413["返回 413 文件过大"]
ValidateSize --> |通过| ValidateMime["校验 MIME 类型"]
ValidateMime --> |非法| Err400b["返回 400 格式不支持"]
ValidateMime --> |合法| ValidateExt["校验扩展名"]
ValidateExt --> |非法| Err400c["返回 400 扩展名不匹配"]
ValidateExt --> |合法| ScanContent["内容扫描防恶意"]
ScanContent --> |危险| Err400d["返回 400 内容不安全"]
ScanContent --> |安全| SaveFile["保存文件并生成缩略图"]
SaveFile --> ReturnURL["返回存储路径与访问 URL"]
Err401 --> End(["结束"])
Err400a --> End
Err413 --> End
Err400b --> End
Err400c --> End
Err400d --> End
ReturnURL --> End
```

图表来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)

- 请求示例
  - POST /api/upload-avatar
  - Content-Type: multipart/form-data
  - 字段：avatar（二进制文件）
- 响应示例
  - { "path": "/public/uploads/avatars/xxx.png", "thumbnail": "/public/uploads/avatars/thumbs/xxx.png", "url": "https://example.com/uploads/avatars/xxx.png" }
- 错误码
  - 400：参数缺失、格式不支持、扩展名不匹配、内容不安全
  - 413：文件过大
  - 401：未授权
  - 500：内部错误

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 调试工具（/api/debug）
- 功能说明
  - 提供系统健康检查、数据库连通性、缓存命中率、磁盘空间等诊断信息
  - 支持执行简单维护命令（如 ping、reset-cache）
- 请求示例
  - GET /api/debug
  - POST /api/debug（Body: { "cmd": "ping" }）
- 响应示例
  - GET: { "db_ok": true, "cache_hit_rate": 0.95, "disk_usage": "45%" }
  - POST: { "status": "ok", "message": "pong" }
- 错误码
  - 401：未授权
  - 500：内部错误

章节来源
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

## 依赖分析
各 API 路由对共享库的依赖如下：
- storage.ts：文件系统操作（读取目录、统计大小、删除文件）
- request-security.ts：鉴权、限流、CORS、请求签名校验
- validation.ts：输入校验（MIME、扩展名、大小、白名单）
- content-length.ts：请求体长度限制与解析

```mermaid
graph LR
Spaces["/api/spaces"] --> Storage["storage.ts"]
Upload["/api/upload-avatar"] --> Storage
Upload --> Validation["validation.ts"]
Upload --> ContentLen["content-length.ts"]
Refresh["/api/cron/refresh"] --> Security["request-security.ts"]
Debug["/api/debug"] --> Security
```

图表来源
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

章节来源
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)

## 性能考虑
- 文件上传
  - 启用分块上传与断点续传（服务端需配合）
  - 限制最大请求体大小，避免内存溢出
  - 异步生成缩略图，减少主线程阻塞
- 存储空间统计
  - 使用惰性计算与缓存，避免频繁扫描大目录
  - 分页返回可回收项，降低单次响应体积
- 定时任务
  - 支持并发控制与任务队列，避免资源争用
  - 任务状态持久化，支持重试与幂等

[本节为通用指导，无需特定文件引用]

## 故障排查指南
- 常见问题
  - 401 未授权：检查鉴权头、令牌有效性、IP 白名单
  - 400 参数错误：确认表单字段名、MIME 类型、扩展名是否符合要求
  - 413 文件过大：调整最大允许大小或客户端分片上传
  - 500 内部错误：查看服务端日志、目录权限、磁盘空间
- 调试步骤
  - 使用 /api/debug 检查数据库连通性与缓存状态
  - 使用 /api/spaces 查看目录占用与可回收项
  - 使用 /api/cron/refresh 触发刷新并观察任务状态

章节来源
- [src/app/api/debug/route.ts](file://src/app/api/debug/route.ts)
- [src/app/api/spaces/route.ts](file://src/app/api/spaces/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

## 结论
本系统管理 API 提供了完善的存储空间管理、定时任务刷新、文件上传与调试工具能力。通过统一的安全与校验机制，确保接口的健壮性与安全性。建议在生产环境中结合监控与日志系统进行持续优化与问题定位。

[本节为总结性内容，无需特定文件引用]

## 附录
- 最佳实践
  - 对所有上传文件进行严格的安全校验与病毒扫描
  - 使用 CDN 或对象存储托管静态资源，减轻服务器压力
  - 对敏感操作（如清理、重置）增加二次确认与审计日志
- 维护操作指导
  - 定期清理过期头像与缓存文件，释放磁盘空间
  - 监控定时任务执行成功率与耗时，及时告警异常
  - 使用调试接口快速定位问题根因

[本节为通用指导，无需特定文件引用]