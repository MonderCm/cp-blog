# 用户管理 API

<cite>
**本文档引用的文件**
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
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考虑](#性能考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向开发者，提供“用户管理”相关 API 的完整规范与实现说明。覆盖以下能力：
- 用户信息获取
- 竞赛历史查询
- 个人资料管理（含头像上传、所有权校验）

文档包含 HTTP 方法、URL 模式、请求参数、响应数据、错误处理、调用示例与参数验证规则，并说明权限控制与数据安全机制。

## 项目结构
用户管理相关的 API 采用 Next.js App Router 的路由组织方式，位于 src/app/api 下：
- /api/user: 用户信息查询
- /api/user/contest-history: 用户竞赛历史查询
- /api/profile: 个人资料读取与更新
- /api/profile/ownership: 资料所有权校验
- /api/upload-avatar: 头像上传

```mermaid
graph TB
Client["客户端"] --> U["/api/user"]
Client --> CH["/api/user/contest-history"]
Client --> P["/api/profile"]
Client --> PO["/api/profile/ownership"]
Client --> UA["/api/upload-avatar"]
subgraph "API 路由"
U
CH
P
PO
UA
end
subgraph "基础设施"
SEC["请求安全<br/>request-security.ts"]
VAL["参数校验<br/>validation.ts"]
DB["数据库客户端<br/>prisma.ts"]
SCHEMA["数据模型<br/>schema.prisma"]
end
U --> SEC
CH --> SEC
P --> SEC
PO --> SEC
UA --> SEC
U --> VAL
CH --> VAL
P --> VAL
PO --> VAL
UA --> VAL
U --> DB
CH --> DB
P --> DB
PO --> DB
UA --> DB
DB --> SCHEMA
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
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 核心组件
- 用户信息查询接口
  - 路径: GET /api/user
  - 功能: 根据用户名或用户标识返回用户基本信息
  - 认证: 可选（公开信息可匿名访问；敏感字段需鉴权）
  - 参数:
    - query.username: 字符串，必填（当未传 userId 时）
    - query.userId: 字符串，必填（当未传 username 时）
  - 响应: 用户基本信息对象（不含敏感字段，除非鉴权通过）
  - 错误:
    - 400 缺少必要参数
    - 404 用户不存在
    - 500 服务器内部错误

- 用户竞赛历史查询接口
  - 路径: GET /api/user/contest-history
  - 功能: 返回指定用户的竞赛参与历史（分页、过滤）
  - 认证: 可选（公开历史可匿名访问；私有历史需鉴权）
  - 参数:
    - query.username|userId: 二选一，必填
    - query.page: 整数，默认 1，最小 1
    - query.pageSize: 整数，默认 20，范围 1-100
    - query.status: 枚举，可选（如 completed, pending, cancelled）
    - query.fromDate|toDate: ISO 日期，可选
  - 响应: 分页结果 { items[], total, page, pageSize }
  - 错误:
    - 400 参数非法
    - 404 用户不存在
    - 500 服务器内部错误

- 个人资料管理接口
  - 路径: GET/PUT /api/profile
  - 功能: 获取或更新当前登录用户的个人资料
  - 认证: 必须（JWT/Bearer Token）
  - 请求体 (PUT):
    - displayName: 字符串，最大长度限制
    - bio: 文本，最大长度限制
    - avatarUrl: 字符串，URL 格式校验
  - 响应: 更新后的个人资料对象
  - 错误:
    - 401 未认证
    - 403 无权操作
    - 400 参数校验失败
    - 500 服务器内部错误

- 资料所有权校验接口
  - 路径: POST /api/profile/ownership
  - 功能: 校验当前用户是否为某资料的拥有者
  - 认证: 必须
  - 请求体:
    - resourceId: 字符串，必填
    - resourceType: 字符串，必填（如 user_profile）
  - 响应: { allowed: boolean }
  - 错误:
    - 401 未认证
    - 403 无权限
    - 400 参数非法

- 头像上传接口
  - 路径: POST /api/upload-avatar
  - 功能: 上传用户头像并返回新 URL
  - 认证: 必须
  - 请求体: multipart/form-data，字段 file（图片）
  - 约束:
    - 类型: image/jpeg, image/png, image/webp
    - 大小: ≤ 2MB
    - 尺寸: 建议正方形，边长 200-1000px
  - 响应: { url: string }
  - 错误:
    - 400 文件不合法
    - 413 文件过大
    - 500 服务器内部错误

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)

## 架构总览
下图展示了从客户端到后端路由、安全校验、参数校验、数据库访问的整体流程。

```mermaid
sequenceDiagram
participant C as "客户端"
participant R as "API 路由"
participant S as "安全校验<br/>request-security.ts"
participant V as "参数校验<br/>validation.ts"
participant D as "数据库客户端<br/>prisma.ts"
participant M as "数据模型<br/>schema.prisma"
C->>R : "HTTP 请求"
R->>S : "解析并校验认证/权限"
alt 需要鉴权
S-->>R : "成功/失败"
opt 失败
R-->>C : "401/403"
end
end
R->>V : "校验请求参数"
V-->>R : "通过/错误"
opt 参数错误
R-->>C : "400"
end
R->>D : "执行数据查询/写入"
D->>M : "读写数据"
M-->>D : "结果"
D-->>R : "结果"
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
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 详细组件分析

### 用户信息查询接口
- 方法: GET
- 路径: /api/user
- 认证: 可选（公开字段无需认证；敏感字段需认证）
- 查询参数:
  - username: 字符串，非空
  - userId: 字符串，非空（与 username 二选一）
- 响应体:
  - id: 字符串
  - username: 字符串
  - displayName: 字符串
  - createdAt: ISO 时间戳
  - updatedAt: ISO 时间戳
- 错误码:
  - 400: 缺少必要参数或参数格式错误
  - 404: 用户不存在
  - 500: 服务器错误

调用示例
- 请求: GET /api/user?username=alice
- 响应: { id, username, displayName, createdAt, updatedAt }

章节来源
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)

### 用户竞赛历史查询接口
- 方法: GET
- 路径: /api/user/contest-history
- 认证: 可选（公开历史无需认证；私有历史需认证）
- 查询参数:
  - username|userId: 二选一，必填
  - page: 整数，默认 1，最小 1
  - pageSize: 整数，默认 20，范围 1-100
  - status: 枚举，可选（completed/pending/cancelled）
  - fromDate|toDate: ISO 日期，可选
- 响应体:
  - items: 数组，每项包含 contestId, contestName, status, score, ratingChange, date
  - total: 总数
  - page: 当前页
  - pageSize: 每页数量
- 错误码:
  - 400: 参数非法
  - 404: 用户不存在
  - 500: 服务器错误

调用示例
- 请求: GET /api/user/contest-history?userId=u1&page=1&pageSize=20&status=completed
- 响应: { items:[...], total: 120, page: 1, pageSize: 20 }

章节来源
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)

### 个人资料管理接口
- 方法: GET, PUT
- 路径: /api/profile
- 认证: 必须（Bearer Token）
- GET 响应体:
  - id: 字符串
  - displayName: 字符串
  - bio: 字符串
  - avatarUrl: 字符串
  - settings: 对象（可选）
- PUT 请求体:
  - displayName: 字符串，最大长度限制
  - bio: 字符串，最大长度限制
  - avatarUrl: 字符串，URL 格式校验
- PUT 响应体: 更新后的个人资料对象
- 错误码:
  - 401: 未认证
  - 403: 无权操作
  - 400: 参数校验失败
  - 500: 服务器错误

调用示例
- 请求: PUT /api/profile
  - 头部: Authorization: Bearer <token>
  - 主体: { displayName: "Alice", bio: "Hello" }
- 响应: { id, displayName, bio, avatarUrl, settings }

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)

### 资料所有权校验接口
- 方法: POST
- 路径: /api/profile/ownership
- 认证: 必须
- 请求体:
  - resourceId: 字符串，必填
  - resourceType: 字符串，必填（如 user_profile）
- 响应体: { allowed: boolean }
- 错误码:
  - 401: 未认证
  - 403: 无权限
  - 400: 参数非法

调用示例
- 请求: POST /api/profile/ownership
  - 主体: { resourceId: "u1", resourceType: "user_profile" }
- 响应: { allowed: true }

章节来源
- [src/app/api/profile/ownership/route.ts](file://src/app/api/profile/ownership/route.ts)

### 头像上传接口
- 方法: POST
- 路径: /api/upload-avatar
- 认证: 必须
- 请求体: multipart/form-data，字段 file
- 约束:
  - 类型: image/jpeg, image/png, image/webp
  - 大小: ≤ 2MB
  - 尺寸: 建议正方形，边长 200-1000px
- 响应体: { url: string }
- 错误码:
  - 400: 文件不合法
  - 413: 文件过大
  - 500: 服务器错误

调用示例
- 请求: POST /api/upload-avatar
  - 头部: Authorization: Bearer <token>
  - 主体: file=<二进制图片>
- 响应: { url: "https://cdn.example.com/avatars/abc123.png" }

章节来源
- [src/app/api/upload-avatar/route.ts](file://src/app/api/upload-avatar/route.ts)

## 依赖关系分析
- 路由层依赖安全模块进行认证与授权检查
- 参数校验统一使用校验模块
- 数据访问通过 Prisma 客户端进行
- 数据模型定义在 schema.prisma

```mermaid
classDiagram
class UserRoute {
+GET()
}
class ContestHistoryRoute {
+GET()
}
class ProfileRoute {
+GET()
+PUT()
}
class OwnershipRoute {
+POST()
}
class UploadAvatarRoute {
+POST()
}
class Security {
+authenticate()
+authorize()
}
class Validator {
+validateQuery()
+validateBody()
}
class PrismaClient {
+query()
+transaction()
}
class Schema {
+User
+Profile
+ContestHistory
}
UserRoute --> Security : "认证/授权"
UserRoute --> Validator : "参数校验"
UserRoute --> PrismaClient : "数据访问"
ContestHistoryRoute --> Security : "认证/授权"
ContestHistoryRoute --> Validator : "参数校验"
ContestHistoryRoute --> PrismaClient : "数据访问"
ProfileRoute --> Security : "认证/授权"
ProfileRoute --> Validator : "参数校验"
ProfileRoute --> PrismaClient : "数据访问"
OwnershipRoute --> Security : "认证/授权"
OwnershipRoute --> Validator : "参数校验"
OwnershipRoute --> PrismaClient : "数据访问"
UploadAvatarRoute --> Security : "认证/授权"
UploadAvatarRoute --> Validator : "参数校验"
UploadAvatarRoute --> PrismaClient : "数据访问"
PrismaClient --> Schema : "映射模型"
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
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 性能考虑
- 分页与限流
  - 竞赛历史接口支持分页，避免一次性返回大量数据
  - 建议在网关层对高频接口设置速率限制（如每分钟请求次数）
- 缓存策略
  - 用户公开信息可短期缓存（如 5 分钟），减少数据库压力
  - 头像 URL 可通过 CDN 缓存提升加载速度
- 数据库优化
  - 为常用查询字段建立索引（如 username、userId、createdAt）
  - 批量写入时使用事务降低锁竞争
- I/O 优化
  - 头像上传异步处理，先返回任务 ID，再回调通知完成

[本节为通用指导，不涉及具体文件分析]

## 故障排查指南
- 常见问题
  - 401 未认证: 检查 Authorization 头是否携带有效 Token
  - 403 无权限: 确认资源归属与角色权限配置
  - 400 参数错误: 检查必填字段、类型与范围约束
  - 404 用户不存在: 核对 username 或 userId 是否正确
  - 413 文件过大: 调整文件大小限制或压缩图片
  - 500 服务器错误: 查看服务端日志与数据库连接状态
- 调试建议
  - 启用详细日志记录请求与响应
  - 使用健康检查端点验证服务可用性
  - 对关键路径添加监控指标（延迟、错误率、吞吐）

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

## 结论
本 API 文档覆盖了用户管理的关键能力：用户信息查询、竞赛历史查询、个人资料管理与头像上传。通过统一的安全与校验模块，确保接口具备一致性与安全性。建议在生产环境启用缓存、限流与监控，以提升稳定性与性能。

[本节为总结性内容，不涉及具体文件分析]

## 附录

### 参数验证规则
- 字符串字段
  - 非空、长度上限、字符集限制（如仅允许字母数字与部分符号）
- 数值字段
  - 范围限制（如 page≥1，pageSize∈[1,100]）
- 枚举字段
  - 限定取值集合（如 status: completed/pending/cancelled）
- 日期字段
  - ISO 格式，fromDate≤toDate
- 文件字段
  - 类型白名单、大小上限、尺寸建议

章节来源
- [src/lib/validation.ts](file://src/lib/validation.ts)

### 权限与安全机制
- 认证
  - 基于 Token 的认证（Bearer），服务端校验签名与有效期
- 授权
  - 资源级权限校验（如 ownership），确保仅所有者可修改
- 输入校验
  - 严格校验所有输入，防止注入与越权
- 输出过滤
  - 敏感字段按角色过滤，避免泄露

章节来源
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### 数据模型概览
- 用户表
  - id: 主键
  - username: 唯一
  - displayName: 显示名
  - email: 邮箱（可选）
  - createdAt: 创建时间
  - updatedAt: 更新时间
- 个人资料表
  - id: 主键
  - userId: 外键关联用户
  - bio: 个人简介
  - avatarUrl: 头像地址
  - settings: 设置（JSON）
- 竞赛历史表
  - id: 主键
  - userId: 外键关联用户
  - contestId: 竞赛标识
  - contestName: 竞赛名称
  - status: 状态
  - score: 得分
  - ratingChange: 评分变化
  - date: 参与时间

章节来源
- [prisma/schema.prisma](file://prisma/schema.prisma)