# Codeforces 适配器

<cite>
**本文引用的文件**   
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)
- [tests/fixtures/platforms/codeforces/user-info.ok.json](file://tests/fixtures/platforms/codeforces/user-info.ok.json)
- [tests/fixtures/platforms/codeforces/user-info.missing.json](file://tests/fixtures/platforms/codeforces/user-info.missing.json)
- [tests/fixtures/platforms/codeforces/contests.ok.json](file://tests/fixtures/platforms/codeforces/contests.ok.json)
- [tests/fixtures/platforms/codeforces/submissions.ok.json](file://tests/fixtures/platforms/codeforces/submissions.ok.json)
- [tests/fixtures/platforms/codeforces/rating.ok.json](file://tests/fixtures/platforms/codeforces/rating.ok.json)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与限流](#性能与限流)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：字段映射与数据模型](#附录字段映射与数据模型)

## 简介
本技术文档聚焦于 Codeforces 平台适配器的实现，系统性阐述其与 Codeforces API 的集成方式，包括用户信息获取、竞赛列表抓取、提交记录同步与评分历史处理。文档覆盖数据解析规则、字段映射、异常处理机制、API 限流策略、缓存方案与性能优化，并提供调试技巧与常见问题解决方案，帮助开发者快速定位问题并稳定运行。

## 项目结构
Codeforces 适配器位于平台适配层，通过统一的平台契约对外暴露能力；上层业务模块（竞赛、提交、评分）通过适配器调用底层 CF API；API 路由层提供 HTTP 接口供前端或外部系统调用。

```mermaid
graph TB
subgraph "应用层"
U["用户信息路由<br/>src/app/api/user/route.ts"]
C["竞赛列表路由<br/>src/app/api/contests/route.ts"]
S["提交记录路由<br/>src/app/api/submissions/route.ts"]
CH["竞赛历史路由<br/>src/app/api/user/contest-history/route.ts"]
end
subgraph "领域层"
P["平台契约<br/>src/domain/platform.ts"]
PR["用户画像<br/>src/domain/profile.ts"]
CT["竞赛模型<br/>src/domain/contest.ts"]
SB["提交模型<br/>src/domain/submission.ts"]
RT["评分模型<br/>src/domain/rating.ts"]
end
subgraph "特性层"
CS["竞赛同步<br/>src/features/contests/contestSync.ts"]
SS["提交同步<br/>src/features/submissions/submissionSync.ts"]
RS["评分同步<br/>src/features/ratings/ratingSync.ts"]
end
subgraph "适配器层"
A["Codeforces 适配器<br/>src/platforms/codeforces/adapter.ts"]
end
subgraph "基础设施"
CF["CF API 客户端<br/>src/lib/cf-api.ts"]
RL["限流器<br/>src/lib/rate-limit.ts"]
end
U --> CS
C --> CS
S --> SS
CH --> RS
CS --> A
SS --> A
RS --> A
A --> CF
CF --> RL
A --> P
A --> PR
A --> CT
A --> SB
A --> RT
```

**图表来源** 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)

**章节来源**
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)

## 核心组件
- Codeforces 适配器：封装对 Codeforces API 的调用，负责请求构造、响应解析、错误转换与领域对象映射。
- CF API 客户端：统一 HTTP 访问与重试、超时、鉴权等通用能力。
- 限流器：基于令牌桶/滑动窗口等策略限制并发与频率，避免触发平台限流。
- 同步特性：分别负责竞赛、提交、评分数据的增量同步、去重与合并。
- 领域模型：定义用户、竞赛、提交、评分等数据结构与约束。

**章节来源**
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)

## 架构总览
整体采用分层架构：应用层路由接收请求，调度特性层进行数据同步，特性层调用平台适配器完成与 Codeforces API 的交互，适配器通过 CF API 客户端发起网络请求，并通过限流器控制速率。领域模型在各层之间传递，保证类型安全与一致性。

```mermaid
sequenceDiagram
participant Client as "客户端"
participant UserRoute as "用户信息路由"
participant ContestRoute as "竞赛路由"
participant SubRoute as "提交路由"
participant SyncC as "竞赛同步"
participant SyncS as "提交同步"
participant SyncR as "评分同步"
participant Adapter as "Codeforces 适配器"
participant CFClient as "CF API 客户端"
participant RateLimiter as "限流器"
Client->>UserRoute : 获取用户信息
Client->>ContestRoute : 拉取竞赛列表
Client->>SubRoute : 同步提交记录
UserRoute->>Adapter : 调用用户接口
ContestRoute->>SyncC : 触发竞赛同步
SubRoute->>SyncS : 触发提交同步
UserRoute->>SyncR : 触发评分历史
SyncC->>Adapter : 获取竞赛列表
SyncS->>Adapter : 获取提交记录
SyncR->>Adapter : 获取评分历史
Adapter->>CFClient : 发起 HTTP 请求
CFClient->>RateLimiter : 检查限流
RateLimiter-->>CFClient : 允许/等待
CFClient-->>Adapter : 返回原始 JSON
Adapter-->>SyncC : 映射为竞赛领域对象
Adapter-->>SyncS : 映射为提交领域对象
Adapter-->>SyncR : 映射为评分领域对象
```

**图表来源** 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

## 详细组件分析

### Codeforces 适配器
适配器承担以下职责：
- 构建 Codeforces API 请求参数（用户名、分页、时间范围等）。
- 解析不同接口的 JSON 响应，校验关键字段并转换为领域对象。
- 将平台特定错误码与消息映射为统一异常，便于上层处理。
- 与限流器协作，确保请求频率符合平台限制。

```mermaid
classDiagram
class CodeforcesAdapter {
+fetchUserProfile(username) Profile
+fetchContests(params) Contest[]
+fetchSubmissions(params) Submission[]
+fetchRatingHistory(username) Rating[]
-buildRequest(endpoint, params) Request
-parseResponse(data, schema) any
-mapError(code, message) Error
}
class CFAPIClient {
+get(url, options) Promise~any~
+post(url, body, options) Promise~any~
-retryOnError(error) void
-timeout(ms) void
}
class RateLimiter {
+acquire() Promise~void~
+release() void
-checkLimit() bool
}
CodeforcesAdapter --> CFAPIClient : "使用"
CFAPIClient --> RateLimiter : "受控"
```

**图表来源** 
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

**章节来源**
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

### 用户信息获取流程
- 路由接收用户名参数，调用适配器获取用户信息。
- 适配器构造用户详情接口请求，CF 客户端执行并返回原始 JSON。
- 适配器校验必要字段（如用户名、头像、注册信息等），缺失时抛出明确异常。
- 领域对象创建后返回给上层，用于展示或后续同步。

```mermaid
sequenceDiagram
participant Route as "用户路由"
participant Adapter as "Codeforces 适配器"
participant CF as "CF API 客户端"
participant RL as "限流器"
Route->>Adapter : fetchUserProfile(username)
Adapter->>CF : GET /api/user.info?usernames=...
CF->>RL : acquire()
RL-->>CF : ok
CF-->>Adapter : 原始JSON
Adapter->>Adapter : 校验必填字段
Adapter-->>Route : Profile 对象
```

**图表来源** 
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

**章节来源**
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)

### 竞赛列表抓取与同步
- 路由触发竞赛同步任务，特性层根据时间范围与状态筛选。
- 适配器调用竞赛列表接口，支持分页与过滤。
- 解析响应后映射为竞赛领域对象，并进行去重与合并。
- 同步结果持久化到存储层，供查询与展示。

```mermaid
flowchart TD
Start(["开始"]) --> BuildParams["构建查询参数<br/>时间范围/状态/分页"]
BuildParams --> CallAPI["调用竞赛列表接口"]
CallAPI --> Parse["解析响应并校验字段"]
Parse --> MapModel["映射为竞赛领域对象"]
MapModel --> Dedup["去重与合并"]
Dedup --> Persist["持久化存储"]
Persist --> End(["结束"])
```

**图表来源** 
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)

**章节来源**
- [src/app/api/contests/route.ts](file://src/app/api/contests/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)

### 提交记录同步
- 路由接收用户名与过滤条件，触发提交同步。
- 适配器调用提交接口，支持按时间、状态、题目等维度筛选。
- 解析并提交记录映射为领域对象，进行增量更新与冲突解决。
- 统计指标（如通过率、最近提交）由特性层计算并缓存。

```mermaid
sequenceDiagram
participant Route as "提交路由"
participant Sync as "提交同步"
participant Adapter as "Codeforces 适配器"
participant CF as "CF API 客户端"
Route->>Sync : 触发同步(用户名, 过滤条件)
Sync->>Adapter : fetchSubmissions(params)
Adapter->>CF : GET /api/contest.list / /api/user.submissions
CF-->>Adapter : 原始JSON
Adapter-->>Sync : Submission[]
Sync->>Sync : 增量合并与统计
Sync-->>Route : 同步结果
```

**图表来源** 
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)

**章节来源**
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)

### 评分历史处理
- 路由触发评分历史同步，特性层根据用户名与时间范围拉取。
- 适配器调用评分接口，解析历史评分点并映射为领域对象。
- 特性层进行时间序列对齐、缺失值填充与图表数据准备。
- 结果可用于可视化展示与趋势分析。

```mermaid
flowchart TD
Start(["开始"]) --> Fetch["拉取评分历史"]
Fetch --> Parse["解析并校验字段"]
Parse --> Map["映射为评分领域对象"]
Map --> Align["时间序列对齐与填充"]
Align --> ChartData["生成图表数据"]
ChartData --> End(["结束"])
```

**图表来源** 
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)

**章节来源**
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)

## 依赖关系分析
适配器依赖 CF API 客户端与限流器，同时与领域模型紧密耦合。特性层通过适配器屏蔽平台差异，保持上层逻辑稳定。

```mermaid
graph LR
Adapter["Codeforces 适配器"] --> CFClient["CF API 客户端"]
CFClient --> RateLimiter["限流器"]
Adapter --> DomainProfile["领域: 用户画像"]
Adapter --> DomainContest["领域: 竞赛"]
Adapter --> DomainSubmission["领域: 提交"]
Adapter --> DomainRating["领域: 评分"]
SyncC["竞赛同步"] --> Adapter
SyncS["提交同步"] --> Adapter
SyncR["评分同步"] --> Adapter
```

**图表来源** 
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)

**章节来源**
- [src/platforms/codeforces/adapter.ts](file://src/platforms/codeforces/adapter.ts)
- [src/lib/cf-api.ts](file://src/lib/cf-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/features/ratings/ratingSync.ts](file://src/features/ratings/ratingSync.ts)

## 性能与限流
- 限流策略：在 CF 客户端层接入限流器，基于令牌桶或滑动窗口控制请求频率，避免触发平台限制。
- 缓存策略：对频繁读取的数据（如竞赛列表、用户基础信息）实施短期缓存，减少重复请求。
- 并发控制：对批量同步任务进行分片与并发限制，防止瞬时高负载。
- 重试与退避：对网络抖动与临时错误进行指数退避重试，提升稳定性。
- 数据裁剪：仅拉取必要字段与时间范围，降低传输与解析开销。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 用户信息缺失：检查用户名字段是否正确、是否存在拼写错误或大小写敏感问题；参考缺失样例确认字段完整性。
- 竞赛列表为空：确认时间范围与状态过滤是否过严；检查分页参数与最大页限制。
- 提交记录不完整：核对时间窗口与状态过滤；确认是否达到平台分页上限；检查去重键是否合理。
- 评分历史断档：检查时间序列对齐逻辑与缺失值填充策略；确认接口返回的时间戳格式。
- 限流错误：观察限流器日志与返回码；适当降低并发或延长间隔；必要时启用队列与背压。

**章节来源**
- [tests/fixtures/platforms/codeforces/user-info.missing.json](file://tests/fixtures/platforms/codeforces/user-info.missing.json)
- [tests/fixtures/platforms/codeforces/contests.ok.json](file://tests/fixtures/platforms/codeforces/contests.ok.json)
- [tests/fixtures/platforms/codeforces/submissions.ok.json](file://tests/fixtures/platforms/codeforces/submissions.ok.json)
- [tests/fixtures/platforms/codeforces/rating.ok.json](file://tests/fixtures/platforms/codeforces/rating.ok.json)

## 结论
Codeforces 适配器通过清晰的层次划分与稳定的契约设计，实现了与 Codeforces API 的高效集成。结合限流、缓存与重试机制，系统在稳定性与性能上具备良好表现。建议在生产环境中持续监控限流与错误率，并根据实际流量调整并发与缓存策略。

[本节为总结性内容，不直接分析具体文件]

## 附录：字段映射与数据模型
- 用户信息：包含用户名、头像、注册国家、注册时间等；缺失字段需明确报错。
- 竞赛：包含 ID、名称、开始时间、持续时间、类型、状态等；时间戳需标准化。
- 提交：包含提交 ID、题目、用户、时间、结果、代码长度等；结果枚举需规范化。
- 评分：包含时间点、评分变化、排名等；时间序列需对齐与填充。

```mermaid
erDiagram
USER {
string username PK
string displayName
string avatarUrl
string country
datetime registrationDate
}
CONTEST {
int id PK
string name
datetime startTime
int durationSeconds
string type
string phase
}
SUBMISSION {
int id PK
int contestId FK
string problemName
string username
datetime creationTime
string result
int codeLength
}
RATING {
int id PK
string username FK
datetime timestamp
int ratingChange
int rank
}
USER ||--o{ SUBMISSION : "has many"
CONTEST ||--o{ SUBMISSION : "contains"
USER ||--o{ RATING : "has history"
```

**图表来源** 
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)

**章节来源**
- [src/domain/profile.ts](file://src/domain/profile.ts)
- [src/domain/contest.ts](file://src/domain/contest.ts)
- [src/domain/submission.ts](file://src/domain/submission.ts)
- [src/domain/rating.ts](file://src/domain/rating.ts)
- [tests/fixtures/platforms/codeforces/user-info.ok.json](file://tests/fixtures/platforms/codeforces/user-info.ok.json)
- [tests/fixtures/platforms/codeforces/contests.ok.json](file://tests/fixtures/platforms/codeforces/contests.ok.json)
- [tests/fixtures/platforms/codeforces/submissions.ok.json](file://tests/fixtures/platforms/codeforces/submissions.ok.json)
- [tests/fixtures/platforms/codeforces/rating.ok.json](file://tests/fixtures/platforms/codeforces/rating.ok.json)