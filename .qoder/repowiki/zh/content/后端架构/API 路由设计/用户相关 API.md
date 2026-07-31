# 用户相关 API

<cite>
**本文引用的文件**   
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细接口说明](#详细接口说明)
6. [依赖分析](#依赖分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 简介
本文件面向开发者与集成方，系统化梳理“用户相关”的 API 端点，覆盖用户信息管理、竞赛历史查询、个人资料操作等能力。文档包含每个端点的 HTTP 方法、URL 路径、请求参数、响应数据、错误码、认证要求、权限控制与数据验证规则，并提供示例与常见问题解决方案，帮助快速对接与排错。

## 项目结构
用户相关 API 基于 Next.js App Router 的路由组织，位于 src/app/api 下：
- 用户基础信息：/api/user
- 用户竞赛历史：/api/user/contest-history
- 个人资料：/api/profile
- 资料所有权校验：/api/profile/ownership
- 头像上传：/api/upload-avatar

```mermaid
graph TB
Client["客户端"] --> U["/api/user"]
Client --> CH["/api/user/contest-history"]
Client --> P["/api/profile"]
Client --> PO["/api/profile/ownership"]
Client --> UA["/api/upload-avatar"]
subgraph "API 层"
U
CH
P
PO
UA
end
subgraph "基础设施"
Sec["request-security.ts<br/>鉴权与安全"]
Val["validation.ts<br/>参数校验"]
DB["prisma.ts / schema.prisma<br/>数据库访问"]
end
U --> Sec
U --> Val
U --> DB
CH --> Sec
CH --> Val
CH --> DB
P --> Sec
P --> Val
P --> DB
PO --> Sec
PO --> Val
PO --> DB
UA --> Sec
UA --> Val
UA --> DB
```

图表来源 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)

## 核心组件
- 鉴权与安全（request-security.ts）
  - 负责解析并校验身份令牌、提取当前用户上下文、校验请求来源与权限范围。
  - 典型职责：JWT/会话校验、角色/权限判定、安全头检查、防重放与速率限制接入点。
- 参数校验（validation.ts）
  - 提供统一的输入校验工具，用于对查询参数、表单字段进行类型与约束校验，返回标准化错误。
- 数据库访问（prisma.ts + schema.prisma）
  - 封装 Prisma 客户端实例，统一事务、连接池与重试策略；schema.prisma 定义用户、资料、提交等实体关系。

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 架构总览
用户相关 API 的请求处理流程如下：
- 客户端发起请求到对应路由处理器
- 路由处理器调用鉴权模块校验身份与权限
- 使用校验模块对入参进行合法性检查
- 通过 Prisma 访问数据库获取或更新数据
- 返回统一格式的 JSON 响应或错误

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由处理器"
participant S as "鉴权模块"
participant V as "校验模块"
participant D as "数据库(Prisma)"
C->>R : "HTTP 请求"
R->>S : "校验身份与权限"
S-->>R : "用户上下文/错误"
R->>V : "校验请求参数"
V-->>R : "校验结果/错误"
R->>D : "读取/写入数据"
D-->>R : "数据/错误"
R-->>C : "JSON 响应"
```

图表来源 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 详细接口说明

### 获取当前用户信息
- 方法：GET
- 路径：/api/user
- 认证要求：需要登录态（携带有效令牌）
- 权限控制：仅允许本人访问
- 请求参数：无
- 响应数据：
  - id：用户唯一标识
  - username：用户名
  - email：邮箱
  - avatarUrl：头像地址
  - createdAt：创建时间
  - updatedAt：更新时间
- 错误码：
  - 401：未认证或令牌无效
  - 500：服务器内部错误

请求示例
- GET /api/user
- 头部：Authorization: Bearer <token>

响应示例
- 200 OK
  - { "id": "u_123", "username": "alice", "email": "alice@example.com", "avatarUrl": "/uploads/avatars/xxx.png", "createdAt": "2025-01-01T00:00:00Z", "updatedAt": "2025-06-01T12:00:00Z" }
- 401 Unauthorized
  - { "error": "未认证" }
- 500 Internal Server Error
  - { "error": "服务器错误" }

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 查询用户竞赛历史
- 方法：GET
- 路径：/api/user/contest-history
- 认证要求：需要登录态（携带有效令牌）
- 权限控制：仅允许本人访问
- 请求参数：
  - page：页码，默认 1
  - pageSize：每页数量，默认 20
  - status：可选过滤状态（如 completed, pending）
  - sortBy：排序字段（如 ratingChange, date）
  - sortOrder：排序方向（asc/desc）
- 响应数据：
  - items：竞赛记录列表（含 contestId、name、platform、ratingChange、date、status 等）
  - total：总数
  - page：当前页
  - pageSize：每页大小
- 错误码：
  - 401：未认证或令牌无效
  - 400：参数非法
  - 500：服务器内部错误

请求示例
- GET /api/user/contest-history?page=1&pageSize=20&sortBy=date&sortOrder=desc
- 头部：Authorization: Bearer <token>

响应示例
- 200 OK
  - { "items": [...], "total": 120, "page": 1, "pageSize": 20 }
- 400 Bad Request
  - { "error": "参数非法" }
- 401 Unauthorized
  - { "error": "未认证" }
- 500 Internal Server Error
  - { "error": "服务器错误" }

章节来源
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 更新个人资料
- 方法：PATCH
- 路径：/api/profile
- 认证要求：需要登录态（携带有效令牌）
- 权限控制：仅允许本人修改自己的资料
- 请求体（部分字段）：
  - username：字符串，长度 2-32，仅字母数字与下划线
  - email：字符串，合法邮箱格式
  - bio：字符串，最大长度 500
  - avatarUrl：字符串，URL 格式
- 响应数据：
  - id：用户唯一标识
  - username：用户名
  - email：邮箱
  - bio：个人简介
  - avatarUrl：头像地址
  - updatedAt：更新时间
- 错误码：
  - 401：未认证或令牌无效
  - 400：参数校验失败
  - 403：无权修改他人资料
  - 409：资源冲突（如邮箱重复）
  - 500：服务器内部错误

请求示例
- PATCH /api/profile
- 头部：Authorization: Bearer <token>
- 请求体：{ "bio": "Hello world", "avatarUrl": "/uploads/avatars/yyy.png" }

响应示例
- 200 OK
  - { "id": "u_123", "username": "alice", "email": "alice@example.com", "bio": "Hello world", "avatarUrl": "/uploads/avatars/yyy.png", "updatedAt": "2025-06-01T12:05:00Z" }
- 400 Bad Request
  - { "error": "参数校验失败" }
- 403 Forbidden
  - { "error": "无权修改他人资料" }
- 409 Conflict
  - { "error": "资源冲突" }
- 500 Internal Server Error
  - { "error": "服务器错误" }

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 校验资料所有权
- 方法：POST
- 路径：/api/profile/ownership
- 认证要求：需要登录态（携带有效令牌）
- 权限控制：仅允许本人校验自身资料所有权
- 请求体：
  - userId：目标用户 ID（通常为当前用户）
- 响应数据：
  - owned：布尔值，表示是否拥有该资料的所有权
- 错误码：
  - 401：未认证或令牌无效
  - 400：参数非法
  - 403：非本人尝试校验
  - 500：服务器内部错误

请求示例
- POST /api/profile/ownership
- 头部：Authorization: Bearer <token>
- 请求体：{ "userId": "u_123" }

响应示例
- 200 OK
  - { "owned": true }
- 401 Unauthorized
  - { "error": "未认证" }
- 403 Forbidden
  - { "error": "非本人尝试校验" }
- 500 Internal Server Error
  - { "error": "服务器错误" }

章节来源
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 上传头像
- 方法：POST
- 路径：/api/upload-avatar
- 认证要求：需要登录态（携带有效令牌）
- 权限控制：仅允许本人上传头像
- 请求体：multipart/form-data
  - file：图片文件（支持 png/jpg/jpeg，最大 2MB）
- 响应数据：
  - avatarUrl：新头像地址
  - message：成功消息
- 错误码：
  - 401：未认证或令牌无效
  - 400：参数非法或文件不合规
  - 403：非本人上传
  - 413：文件过大
  - 500：服务器内部错误

请求示例
- POST /api/upload-avatar
- 头部：Authorization: Bearer <token>
- 请求体：multipart/form-data，字段 file 为图片二进制

响应示例
- 200 OK
  - { "avatarUrl": "/uploads/avatars/zzz.png", "message": "头像上传成功" }
- 400 Bad Request
  - { "error": "参数非法或文件不合规" }
- 413 Payload Too Large
  - { "error": "文件过大" }
- 403 Forbidden
  - { "error": "非本人上传" }
- 500 Internal Server Error
  - { "error": "服务器错误" }

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 依赖分析
- 路由层依赖鉴权与校验模块，确保所有用户相关接口具备一致的安全与输入保障。
- 数据层通过 Prisma 统一访问数据库，避免分散的 SQL 拼接与连接管理问题。
- 各接口之间保持松耦合，便于独立扩展与维护。

```mermaid
graph LR
U["/api/user"] --> RS["request-security.ts"]
U --> VL["validation.ts"]
U --> PR["prisma.ts"]
CH["/api/user/contest-history"] --> RS
CH --> VL
CH --> PR
P["/api/profile"] --> RS
P --> VL
P --> PR
PO["/api/profile/ownership"] --> RS
PO --> VL
PO --> PR
UA["/api/upload-avatar"] --> RS
UA --> VL
UA --> PR
```

图表来源 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 性能考虑
- 分页与排序：竞赛历史接口建议合理设置 pageSize，避免一次性拉取过多数据。
- 缓存策略：对于只读数据（如用户公开资料），可在网关或 CDN 层做短期缓存。
- 数据库索引：对用户表与竞赛历史表的常用查询字段建立索引，提升检索效率。
- 上传优化：头像上传应进行服务端压缩与格式校验，减少存储与带宽消耗。

## 故障排查指南
- 401 未认证
  - 检查 Authorization 头是否正确携带 Bearer 令牌
  - 确认令牌未过期且签名有效
- 400 参数非法
  - 核对必填字段与格式（如邮箱、用户名长度、排序字段）
  - 查看 validation.ts 中的校验规则
- 403 权限不足
  - 确认请求用户与目标资源是否为同一人
  - 检查 ownership 校验逻辑
- 409 资源冲突
  - 常见于邮箱或用户名重复，需先释放或更换
- 413 文件过大
  - 调整上传文件大小限制或前端压缩后再上传
- 500 服务器错误
  - 查看后端日志，定位数据库连接或业务异常

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 结论
本文档为用户相关 API 提供了端到端的说明，涵盖认证、权限、参数校验、数据模型与错误处理。建议集成方在对接时严格遵循参数规范与权限控制，结合缓存与索引优化提升整体性能。若遇到异常，可依据故障排查指南快速定位与解决。