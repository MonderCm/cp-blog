# 提交记录 API

<cite>
**本文引用的文件**   
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)
- [tests/fixtures/platforms/codeforces/submissions.ok.json](file://tests/fixtures/platforms/codeforces/submissions.ok.json)
- [tests/fixtures/platforms/atcoder/history.ok.json](file://tests/fixtures/platforms/atcoder/history.ok.json)
- [tests/fixtures/platforms/nowcoder/submissions.ok.json](file://tests/fixtures/platforms/nowcoder/submissions.ok.json)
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
本文件面向“提交记录”相关 API，覆盖以下能力：
- 提交列表查询：支持按用户、平台、状态等维度过滤与分页。
- 提交详情获取：返回单条提交的完整信息（含评测结果、时间戳、题目信息等）。
- 提交统计分析：基于本地缓存与数据库聚合统计（如通过率、最近提交趋势等）。
- 数据同步：从各代码评测平台拉取并提交至本地存储，保证一致性。

文档包含 HTTP 方法、URL 模式、请求参数、响应数据结构、错误码与处理策略，并说明与代码评测系统的集成方式（Codeforces、AtCoder、NowCoder）以及性能监控要点。

## 项目结构
提交记录相关的后端接口位于 Next.js App Router 的 API 路由中，核心实现分布在 features、domain、infrastructure 与 lib 层：
- API 路由：src/app/api/submissions/route.ts
- 业务逻辑：src/features/submissions/*（同步、统计、缓存）
- 领域模型：src/domain/submission.ts
- 数据访问：prisma/schema.prisma、src/lib/prisma.ts、src/infrastructure/database/client.ts
- 平台适配：src/platforms/*/adapter.ts
- 通用工具：src/lib/http/client.ts、src/lib/rate-limit.ts、src/lib/validation.ts、src/lib/request-security.ts、src/lib/content-length.ts

```mermaid
graph TB
Client["客户端"] --> API["API 路由<br/>src/app/api/submissions/route.ts"]
API --> Sync["提交同步服务<br/>src/features/submissions/submissionSync.ts"]
API --> Stats["提交统计服务<br/>src/features/submissions/submissionStats.ts"]
API --> Cache["提交缓存服务<br/>src/features/submissions/submissionCache.ts"]
API --> Domain["领域模型<br/>src/domain/submission.ts"]
API --> DB["数据库客户端<br/>src/lib/prisma.ts / src/infrastructure/database/client.ts"]
Sync --> PlatformCF["Codeforces 适配器<br/>src/platforms/codeforces/adapter.ts"]
Sync --> PlatformAC["AtCoder 适配器<br/>src/platforms/atcoder/adapter.ts"]
Sync --> PlatformNC["NowCoder 适配器<br/>src/platforms/nowcoder/adapter.ts"]
Sync --> HTTP["HTTP 客户端<br/>src/lib/http/client.ts"]
API --> RateLimit["限流器<br/>src/lib/rate-limit.ts"]
API --> Security["请求安全校验<br/>src/lib/request-security.ts"]
API --> Validation["参数校验<br/>src/lib/validation.ts"]
```

**图示来源** 
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

**章节来源**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

## 核心组件
- API 路由（提交记录）
  - 职责：接收 HTTP 请求，参数校验与安全校验，调用业务服务，返回统一 JSON 响应。
  - 关键流程：鉴权与限流 → 参数校验 → 读取或写入缓存/数据库 → 组装响应。
- 提交同步服务
  - 职责：对接外部平台（Codeforces/AtCoder/NowCoder），拉取提交历史，去重合并后持久化。
  - 关键点：平台适配器抽象、增量同步、失败重试、速率限制。
- 提交统计服务
  - 职责：基于本地数据计算通过率、最近提交趋势、状态分布等指标。
  - 关键点：聚合查询、缓存命中、结果序列化。
- 提交缓存服务
  - 职责：提供内存/本地缓存读写，降低数据库压力，提升列表与详情查询性能。
  - 关键点：过期策略、键空间设计、并发安全。
- 领域模型
  - 职责：定义提交记录的字段、枚举与约束，贯穿 API、服务与存储层。
- 数据访问层
  - 职责：封装 Prisma/SQLite 客户端，提供事务、迁移与连接管理。

**章节来源**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

## 架构总览
下图展示了从客户端到平台适配器的端到端调用链，涵盖列表查询、详情获取、统计分析与数据同步。

```mermaid
sequenceDiagram
participant C as "客户端"
participant A as "API 路由<br/>submissions/route.ts"
participant S as "提交同步服务<br/>submissionSync.ts"
participant ST as "提交统计服务<br/>submissionStats.ts"
participant K as "提交缓存服务<br/>submissionCache.ts"
participant D as "数据库客户端<br/>prisma.ts / client.ts"
participant P1 as "Codeforces 适配器"
participant P2 as "AtCoder 适配器"
participant P3 as "NowCoder 适配器"
Note over C,A : 列表查询
C->>A : GET /api/submissions?user=&platform=&status=&page=
A->>K : 读取缓存(条件匹配)
alt 缓存命中
K-->>A : 返回列表
else 缓存未命中
A->>D : 查询数据库(过滤+分页)
D-->>A : 原始数据
A->>ST : 可选聚合(统计摘要)
ST-->>A : 统计结果
A->>K : 写入缓存
A-->>C : 返回列表
end
Note over C,A : 详情获取
C->>A : GET /api/submissions/ : id
A->>K : 读取详情缓存
alt 命中
K-->>A : 详情对象
else 未命中
A->>D : 按主键查询
D-->>A : 详情对象
A->>K : 写入详情缓存
A-->>C : 详情对象
end
Note over C,A : 数据同步
C->>A : POST /api/submissions/sync?platform=&user=
A->>S : 触发同步任务
S->>P1 : 拉取 Codeforces 提交
S->>P2 : 拉取 AtCoder 提交
S->>P3 : 拉取 NowCoder 提交
S->>D : 批量写入/更新
S-->>A : 同步结果(计数/错误)
A-->>C : 同步完成响应
```

**图示来源** 
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

## 详细组件分析

### API 路由：提交记录
- URL 模式与方法
  - GET /api/submissions
    - 用途：提交列表查询（支持过滤与分页）
    - 查询参数：
      - user: 用户名或 ID（必填）
      - platform: 平台标识（codeforces/atcoder/nowcoder，可选）
      - status: 提交状态（如 accepted/pending/rejected，可选）
      - page: 页码（默认 1）
      - pageSize: 每页数量（默认 20，上限由服务端限制）
      - sort: 排序字段（如 time，默认 desc）
    - 响应体：
      - data: 提交记录数组
      - meta: { total, page, pageSize }
      - stats: 可选统计摘要（通过率、最近 N 条趋势）
    - 错误码：
      - 400：参数校验失败（缺失必填项、非法值）
      - 401：未授权或缺少认证头
      - 429：请求频率超限
      - 500：服务器内部错误
  - GET /api/submissions/:id
    - 用途：提交详情获取
    - 路径参数：
      - id: 提交记录主键
    - 响应体：
      - data: 提交详情对象（含题目、平台、状态、时间戳、评测输出等）
    - 错误码：同上
  - POST /api/submissions/sync
    - 用途：触发数据同步（拉取指定平台与用户的提交历史）
    - 查询参数：
      - platform: 平台标识（必填）
      - user: 用户名或 ID（必填）
      - force: 是否强制全量同步（可选，默认 false）
    - 响应体：
      - data: { syncedCount, errorCount, message }
    - 错误码：同上

- 处理流程
  - 请求进入后执行安全校验与限流检查。
  - 对查询参数进行类型与范围校验。
  - 列表查询优先命中缓存；未命中则查询数据库，并回填缓存。
  - 详情查询按主键检索，支持缓存加速。
  - 同步接口调用同步服务，异步或同步返回任务结果。

```mermaid
flowchart TD
Start(["请求进入"]) --> CheckAuth["安全校验与鉴权"]
CheckAuth --> AuthOK{"鉴权通过?"}
AuthOK --> |否| Err401["返回 401"]
AuthOK --> |是| RateLimit["限流检查"]
RateLimit --> LimitOK{"未超限?"}
LimitOK --> |否| Err429["返回 429"]
LimitOK --> |是| Validate["参数校验"]
Validate --> Valid{"参数合法?"}
Valid --> |否| Err400["返回 400"]
Valid --> |是| Route["路由分发<br/>列表/详情/同步"]
Route --> List["列表查询<br/>缓存→DB→统计"]
Route --> Detail["详情查询<br/>缓存→DB"]
Route --> Sync["数据同步<br/>平台适配器→DB"]
List --> Return["返回响应"]
Detail --> Return
Sync --> Return
Return --> End(["结束"])
```

**图示来源** 
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

**章节来源**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)

### 提交同步服务
- 功能要点
  - 平台适配：分别对接 Codeforces、AtCoder、NowCoder 的提交历史接口。
  - 增量同步：基于时间戳或版本号避免重复拉取。
  - 去重合并：以平台+用户+题目+提交时间为唯一键，合并差异。
  - 错误处理：网络异常、平台限频、解析失败时重试与降级。
- 关键流程
  - 接收同步请求，校验平台与用户。
  - 根据平台选择适配器，拉取提交列表。
  - 转换平台数据为统一领域模型。
  - 批量写入数据库，记录同步结果。

```mermaid
sequenceDiagram
participant API as "API 路由"
participant Sync as "提交同步服务"
participant Adapter as "平台适配器"
participant HTTP as "HTTP 客户端"
participant DB as "数据库客户端"
API->>Sync : 触发同步(platform,user,force)
Sync->>Adapter : 拉取提交历史
Adapter->>HTTP : 发起平台 API 请求
HTTP-->>Adapter : 返回原始数据
Adapter-->>Sync : 转换为领域模型
Sync->>DB : 批量写入/更新
DB-->>Sync : 写入结果
Sync-->>API : 返回同步统计
```

**图示来源** 
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

**章节来源**
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 提交统计服务
- 功能要点
  - 统计维度：通过率、状态分布、最近提交趋势、平台对比。
  - 数据来源：优先使用缓存，未命中则聚合数据库。
  - 输出格式：结构化统计对象，便于前端图表渲染。
- 关键流程
  - 接收过滤条件（用户、平台、时间窗口）。
  - 查询或缓存聚合结果。
  - 返回统计摘要。

```mermaid
flowchart TD
Start(["统计请求"]) --> Filter["解析过滤条件"]
Filter --> CacheCheck["检查缓存"]
CacheCheck --> Hit{"命中?"}
Hit --> |是| ReturnCache["返回缓存统计"]
Hit --> |否| Query["聚合数据库"]
Query --> Build["构建统计对象"]
Build --> SaveCache["写入缓存"]
SaveCache --> Return["返回统计结果"]
```

**图示来源** 
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

**章节来源**
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

### 提交缓存服务
- 功能要点
  - 缓存键设计：按查询条件生成稳定键（用户、平台、状态、分页等）。
  - 过期策略：TTL 控制，避免脏读。
  - 并发安全：锁或原子写入，防止缓存击穿。
- 关键操作
  - get(key): 读取缓存
  - set(key, value, ttl): 写入缓存
  - invalidate(pattern): 失效特定键

```mermaid
classDiagram
class SubmissionCache {
+get(key) any
+set(key, value, ttl) void
+invalidate(pattern) void
-buildKey(params) string
-serialize(data) string
-deserialize(data) any
}
```

**图示来源** 
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)

**章节来源**
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)

### 领域模型：提交记录
- 字段说明（示例）
  - id: 主键
  - userId: 用户标识
  - platform: 平台名称
  - problemId: 题目标识
  - status: 提交状态（accepted/pending/rejected 等）
  - submittedAt: 提交时间
  - updatedAt: 更新时间
  - details: 评测详情（JSON）
- 约束与索引
  - 唯一键：platform + userId + problemId + submittedAt
  - 索引：userId、platform、status、submittedAt

```mermaid
erDiagram
SUBMISSION {
uuid id PK
string userId
string platform
string problemId
enum status
datetime submittedAt
datetime updatedAt
json details
}
```

**图示来源** 
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

**章节来源**
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)

### 数据访问层
- 职责
  - 封装数据库客户端，提供连接、事务、迁移能力。
  - 暴露统一的 CRUD 接口供上层服务调用。
- 关键点
  - 连接池配置与重试机制。
  - 迁移脚本管理与版本控制。

```mermaid
classDiagram
class DatabaseClient {
+connect() void
+query(sql, params) ResultSet
+transaction(fn) Result
+migrate() void
+close() void
}
```

**图示来源** 
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

**章节来源**
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

### 平台适配器（与代码评测系统集成）
- 适配器职责
  - 将平台原始响应转换为统一领域模型。
  - 处理平台特有字段与错误码。
- 集成要点
  - 鉴权：平台 Token 或 Cookie。
  - 限频：遵守平台速率限制。
  - 容错：超时、重试、降级。

```mermaid
classDiagram
class CodeforcesAdapter {
+fetchSubmissions(user) Submission[]
+parseResponse(raw) Submission[]
-handleError(err) Error
}
class AtCoderAdapter {
+fetchSubmissions(user) Submission[]
+parseResponse(raw) Submission[]
-handleError(err) Error
}
class NowCoderAdapter {
+fetchSubmissions(user) Submission[]
+parseResponse(raw) Submission[]
-handleError(err) Error
}
```

**图示来源** 
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

**章节来源**
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

## 依赖关系分析
- 模块耦合
  - API 路由依赖验证、安全、限流与业务服务。
  - 同步服务依赖平台适配器与数据库客户端。
  - 统计服务依赖缓存与数据库聚合。
- 外部依赖
  - 平台 API（Codeforces/AtCoder/NowCoder）
  - HTTP 客户端（超时、重试、代理）
  - 数据库（Prisma/SQLite）

```mermaid
graph LR
API["API 路由"] --> Validation["参数校验"]
API --> Security["安全校验"]
API --> RateLimit["限流"]
API --> Sync["同步服务"]
API --> Stats["统计服务"]
API --> Cache["缓存服务"]
Sync --> Adapters["平台适配器"]
Sync --> DB["数据库客户端"]
Stats --> Cache
Stats --> DB
```

**图示来源** 
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

**章节来源**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/submissions/submissionStats.ts](file://src/features/submissions/submissionStats.ts)
- [src/features/submissions/submissionCache.ts](file://src/features/submissions/submissionCache.ts)
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/platforms/nowcoder/adapter.ts](file://src/platforms/nowcoder/adapter.ts)

## 性能考虑
- 缓存策略
  - 列表与详情均启用缓存，减少数据库压力。
  - 合理设置 TTL，平衡一致性与性能。
- 分页与排序
  - 限制 pageSize 上限，避免大结果集。
  - 使用索引字段排序（如 submittedAt）。
- 限流与退避
  - 对高频接口实施限流，保护后端与平台 API。
  - 平台拉取采用指数退避与重试。
- 监控与度量
  - 记录接口耗时、缓存命中率、错误率。
  - 定期导出慢查询日志，优化 SQL。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题
  - 参数校验失败：检查必填字段与取值范围。
  - 鉴权失败：确认认证头与权限。
  - 限流触发：降低请求频率或申请更高配额。
  - 平台拉取失败：检查网络、Token、平台限频。
  - 数据库错误：查看连接池、迁移状态与索引。
- 定位步骤
  - 查看请求日志与响应体。
  - 检查缓存键与 TTL。
  - 核对平台适配器解析逻辑。
  - 审查数据库事务与回滚。

**章节来源**
- [src/lib/validation.ts](file://src/lib/validation.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/http/client.ts](file://src/lib/http/client.ts)
- [src/lib/prisma.ts](file://src/lib/prisma.ts)

## 结论
本 API 围绕提交记录提供完整的查询、详情、统计与同步能力，结合缓存与数据库分层设计，确保高可用与高性能。通过平台适配器抽象，系统可灵活扩展更多评测平台。建议在生产环境完善监控告警与容量规划，持续优化查询与同步性能。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 平台测试样例
  - Codeforces 提交样例：tests/fixtures/platforms/codeforces/submissions.ok.json
  - AtCoder 提交样例：tests/fixtures/platforms/atcoder/history.ok.json
  - NowCoder 提交样例：tests/fixtures/platforms/nowcoder/submissions.ok.json
- 内容长度限制
  - 参考：src/lib/content-length.ts

**章节来源**
- [tests/fixtures/platforms/codeforces/submissions.ok.json](file://tests/fixtures/platforms/codeforces/submissions.ok.json)
- [tests/fixtures/platforms/atcoder/history.ok.json](file://tests/fixtures/platforms/atcoder/history.ok.json)
- [tests/fixtures/platforms/nowcoder/submissions.ok.json](file://tests/fixtures/platforms/nowcoder/submissions.ok.json)
- [src/lib/content-length.ts](file://src/lib/content-length.ts)