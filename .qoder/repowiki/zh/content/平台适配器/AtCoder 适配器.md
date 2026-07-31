# AtCoder 适配器

<cite>
**本文引用的文件**   
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [tests/fixtures/platforms/atcoder/history.ok.json](file://tests/fixtures/platforms/atcoder/history.ok.json)
- [tests/fixtures/platforms/atcoder/problems.ok.json](file://tests/fixtures/platforms/atcoder/problems.ok.json)
- [tests/fixtures/platforms/atcoder/submissions.ok.json](file://tests/fixtures/platforms/atcoder/submissions.ok.json)
- [tests/atcoder-adapter.test.mjs](file://tests/atcoder-adapter.test.mjs)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排除指南](#故障排除指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本技术文档聚焦于 AtCoder 平台适配器的实现与集成，覆盖用户资料获取、竞赛信息管理、问题集处理与提交记录同步等关键能力。文档从系统架构、数据流、处理逻辑、反爬策略、请求重试机制、数据一致性保证等方面展开，并提供测试用例与故障排除建议，帮助开发者快速理解并扩展该适配器。

## 项目结构
AtCoder 适配器位于平台适配层，通过统一的平台契约对外暴露能力；API 路由层负责接收外部请求，调用领域服务与基础设施（HTTP 客户端、限流、缓存等）完成数据同步与转换；测试套件提供断言与回归保障。

```mermaid
graph TB
subgraph "应用层"
API_Profile["API: /api/profile"]
API_Submissions["API: /api/submissions"]
API_User["API: /api/user/*"]
Cron_Refresh["Cron: /api/cron/refresh"]
end
subgraph "平台适配层"
AC_Adapter["AtCoder 适配器<br/>src/platforms/atcoder/adapter.ts"]
Contracts["平台契约<br/>src/platforms/contracts.ts"]
Domain_Platform["领域模型: platform<br/>src/domain/platform.ts"]
end
subgraph "领域功能"
ContestSync["竞赛同步<br/>src/features/contests/contestSync.ts"]
SubmissionSync["提交同步<br/>src/features/submissions/submissionSync.ts"]
end
subgraph "基础设施"
ATC_API["AtCoder API 封装<br/>src/lib/atc-api.ts"]
HTTP_Client["HTTP 客户端<br/>src/infrastructure/http/client.ts"]
RateLimit["速率限制<br/>src/lib/rate-limit.ts"]
RequestSec["请求安全<br/>src/lib/request-security.ts"]
end
API_Profile --> AC_Adapter
API_Submissions --> AC_Adapter
API_User --> AC_Adapter
Cron_Refresh --> ContestSync
ContestSync --> AC_Adapter
SubmissionSync --> AC_Adapter
AC_Adapter --> ATC_API
ATC_API --> HTTP_Client
AC_Adapter --> RateLimit
AC_Adapter --> RequestSec
AC_Adapter --> Contracts
AC_Adapter --> Domain_Platform
```

图表来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

章节来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

## 核心组件
- AtCoder 适配器：统一实现平台契约，封装用户资料、竞赛、问题集、提交记录的抓取、解析与转换。
- AtCoder API 封装：对 AtCoder 公开接口进行稳定封装，包括 JSON 接口与 HTML 页面解析。
- 速率限制与安全：控制并发与频率，注入必要请求头与鉴权参数，降低被反爬拦截风险。
- 领域服务：竞赛同步与提交同步，协调多次 API 调用与数据合并。
- API 路由：对外暴露 RESTful 接口，供前端或定时任务调用。

章节来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

## 架构总览
AtCoder 适配器遵循“契约优先”的设计，上层通过平台契约调用，适配器内部组合 AtCoder API 封装、速率限制与安全模块，将原始数据转换为领域模型，再由领域服务完成持久化与合并。

```mermaid
sequenceDiagram
participant Client as "调用方"
participant API as "API 路由"
participant Adapter as "AtCoder 适配器"
participant ATC as "AtCoder API 封装"
participant Net as "HTTP 客户端"
participant RL as "速率限制"
participant Sec as "请求安全"
Client->>API : "请求用户资料/提交/竞赛"
API->>Adapter : "调用适配器方法"
Adapter->>RL : "检查/等待配额"
Adapter->>Sec : "构造安全请求头/参数"
Adapter->>ATC : "发起 API 调用"
ATC->>Net : "发送 HTTP 请求"
Net-->>ATC : "返回响应(HTML/JSON)"
ATC-->>Adapter : "标准化数据"
Adapter-->>API : "领域模型对象"
API-->>Client : "结构化响应"
```

图表来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

## 详细组件分析

### AtCoder 适配器
- 职责
  - 实现平台契约，暴露用户资料、竞赛列表、问题集、提交记录等能力。
  - 协调 HTML 页面解析与 JSON API 调用，统一错误码与异常语义。
  - 管理请求重试、退避策略与幂等键，确保数据一致性。
- 关键流程
  - 用户资料：优先走 JSON 接口，失败回退到 HTML 解析。
  - 竞赛信息：拉取竞赛列表与详情，合并去重，更新本地缓存。
  - 问题集：按竞赛 ID 拉取题目清单，映射为领域模型。
  - 提交记录：分页拉取提交，增量同步至存储，计算统计指标。
- 反爬与重试
  - 基于速率限制器控制 QPS，避免触发阈值。
  - 对 429/5xx 进行指数退避重试，设置最大重试次数与超时。
  - 注入 User-Agent、Referer、Cookie 等头部，模拟浏览器行为。
- 数据一致性
  - 使用幂等键（如用户名+时间戳+版本号）避免重复写入。
  - 事务性合并：先落盘再校验，失败回滚或补偿。

```mermaid
flowchart TD
Start(["进入适配器方法"]) --> CheckRate["检查速率限制"]
CheckRate --> BuildReq["构建安全请求"]
BuildReq --> CallAPI["调用 AtCoder API"]
CallAPI --> Resp{"响应类型"}
Resp --> |JSON| ParseJSON["解析 JSON 数据"]
Resp --> |HTML| ParseHTML["解析 HTML 页面"]
ParseJSON --> MapModel["映射为领域模型"]
ParseHTML --> MapModel
MapModel --> Validate["校验与清洗"]
Validate --> Persist["持久化/缓存"]
Persist --> End(["返回结果"])
```

图表来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

章节来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)

### AtCoder API 封装
- 职责
  - 封装 AtCoder 的 JSON 接口与 HTML 页面解析。
  - 统一错误处理、重试与降级策略。
  - 提供稳定的数据结构给适配器使用。
- 典型接口
  - 用户历史与评分：JSON 接口返回历史记录与评级变化。
  - 竞赛列表与详情：JSON 接口返回竞赛元数据。
  - 问题集：JSON 接口返回题目清单与标签。
  - 提交记录：JSON 接口返回提交状态、代码片段与评测结果。
- 解析策略
  - 优先 JSON，失败时尝试 HTML 解析（选择器定位字段）。
  - 对缺失字段进行默认值填充与类型转换。

```mermaid
classDiagram
class AtCoderAPI {
+fetchUserProfile(username) Promise
+fetchContestList() Promise
+fetchContestDetail(contestId) Promise
+fetchProblems(contestId) Promise
+fetchSubmissions(username, contestId) Promise
-parseHTML(html, selector) any
-retryWithBackoff(fn, options) Promise
}
```

图表来源
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)

章节来源
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)

### 速率限制与安全
- 速率限制
  - 令牌桶或滑动窗口算法控制并发与频率。
  - 支持按域名或端点维度隔离配额。
- 请求安全
  - 注入必要的请求头（User-Agent、Referer、Accept-Language）。
  - 可选 Cookie 注入以维持会话状态。
  - 敏感参数加密传输与签名校验。

```mermaid
flowchart TD
Enter(["进入请求链路"]) --> CheckQuota["检查配额"]
CheckQuota --> QuotaOK{"配额可用?"}
QuotaOK --> |否| Wait["等待/排队"]
QuotaOK --> |是| InjectHeaders["注入安全头"]
InjectHeaders --> Send["发送请求"]
Send --> Done(["完成"])
Wait --> Send
```

图表来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

章节来源
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)

### API 路由层
- 用户资料路由
  - 输入：用户名、可选刷新标志。
  - 输出：用户基本信息、评分历史、最近提交摘要。
- 提交记录路由
  - 输入：用户名、竞赛 ID、页码、过滤条件。
  - 输出：提交列表、统计指标（通过率、平均用时）。
- 用户路由
  - 竞赛历史：拉取并合并用户参与过的竞赛记录。
- Cron 刷新路由
  - 定时触发全量或增量同步，保证数据新鲜度。

```mermaid
sequenceDiagram
participant FE as "前端/调用方"
participant ProfileAPI as "/api/profile"
participant SubmissionsAPI as "/api/submissions"
participant UserAPI as "/api/user/*"
participant CronAPI as "/api/cron/refresh"
participant Adapter as "AtCoder 适配器"
FE->>ProfileAPI : "GET /api/profile?username=..."
ProfileAPI->>Adapter : "获取用户资料"
Adapter-->>ProfileAPI : "返回用户资料"
ProfileAPI-->>FE : "结构化响应"
FE->>SubmissionsAPI : "GET /api/submissions?username=...&contestId=..."
SubmissionsAPI->>Adapter : "获取提交记录"
Adapter-->>SubmissionsAPI : "返回提交列表"
SubmissionsAPI-->>FE : "结构化响应"
FE->>UserAPI : "GET /api/user/contest-history?username=..."
UserAPI->>Adapter : "获取竞赛历史"
Adapter-->>UserAPI : "返回竞赛历史"
UserAPI-->>FE : "结构化响应"
CronAPI->>Adapter : "触发刷新任务"
Adapter-->>CronAPI : "返回同步结果"
```

图表来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)

章节来源
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)
- [src/app/api/user/route.ts](file://src/app/api/user/route.ts)
- [src/app/api/user/contest-history/route.ts](file://src/app/api/user/contest-history/route.ts)
- [src/app/api/cron/refresh/route.ts](file://src/app/api/cron/refresh/route.ts)

### 领域服务：竞赛与提交同步
- 竞赛同步
  - 拉取竞赛列表与详情，合并去重，更新缓存。
  - 支持增量同步（仅拉取变更的竞赛）。
- 提交同步
  - 分页拉取提交记录，增量合并至存储。
  - 计算统计指标（AC/RE/TLE/MLE 等），生成可视化数据。

```mermaid
flowchart TD
Start(["开始同步"]) --> FetchList["拉取竞赛/提交列表"]
FetchList --> Merge["合并与去重"]
Merge --> Validate["校验数据完整性"]
Validate --> Persist["持久化/缓存更新"]
Persist --> Stats["计算统计指标"]
Stats --> End(["结束"])
```

图表来源
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

章节来源
- [src/features/contests/contestSync.ts](file://src/features/contests/contestSync.ts)
- [src/features/submissions/submissionSync.ts](file://src/features/submissions/submissionSync.ts)

### 平台契约与领域模型
- 平台契约
  - 定义统一的方法签名与返回结构，屏蔽底层差异。
- 领域模型
  - 用户、竞赛、问题、提交等实体，保证跨平台一致性。

```mermaid
classDiagram
class PlatformContract {
+getUserProfile(username) Promise
+getContestList() Promise
+getProblems(contestId) Promise
+getSubmissions(username, contestId) Promise
}
class AtCoderAdapter {
+getUserProfile(username) Promise
+getContestList() Promise
+getProblems(contestId) Promise
+getSubmissions(username, contestId) Promise
}
class DomainPlatform {
<<interface>>
+id : string
+name : string
+url : string
}
PlatformContract <|.. AtCoderAdapter : "实现"
AtCoderAdapter --> DomainPlatform : "使用"
```

图表来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)

章节来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

## 依赖关系分析
- 耦合与内聚
  - 适配器高内聚地封装 AtCoder 特定逻辑，低耦合地依赖契约与领域模型。
  - API 路由层仅关注请求转发与响应格式化。
- 外部依赖
  - HTTP 客户端用于网络通信。
  - 速率限制与安全模块用于稳定性与安全性。
- 循环依赖
  - 适配器不反向依赖路由层，避免循环。

```mermaid
graph LR
Contracts["平台契约"] --> Adapter["AtCoder 适配器"]
Domain["领域模型"] --> Adapter
Adapter --> ATC_API["AtCoder API 封装"]
ATC_API --> HTTP["HTTP 客户端"]
Adapter --> RateLimit["速率限制"]
Adapter --> RequestSec["请求安全"]
Routes["API 路由"] --> Adapter
```

图表来源
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/lib/rate-limit.ts](file://src/lib/rate-limit.ts)
- [src/lib/request-security.ts](file://src/lib/request-security.ts)
- [src/app/api/profile/route.ts](file://src/app/api/profile/route.ts)
- [src/app/api/submissions/route.ts](file://src/app/api/submissions/route.ts)

章节来源
- [src/platforms/atcoder/adapter.ts](file://src/platforms/atcoder/adapter.ts)
- [src/lib/atc-api.ts](file://src/lib/atc-api.ts)
- [src/platforms/contracts.ts](file://src/platforms/contracts.ts)
- [src/domain/platform.ts](file://src/domain/platform.ts)

## 性能考量
- 缓存策略
  - 对热点数据（用户资料、竞赛列表）启用短期缓存，减少重复请求。
- 并发控制
  - 使用速率限制器限制并发，避免触发服务端限流。
- 增量同步
  - 仅拉取变更数据，降低带宽与 CPU 消耗。
- 超时与重试
  - 合理设置超时与重试次数，提升鲁棒性。

[本节为通用指导，无需具体文件引用]

## 故障排除指南
- 常见问题
  - 429 Too Many Requests：检查速率限制配置与重试间隔。
  - 403 Forbidden：确认请求头与 Cookie 是否完整。
  - HTML 解析失败：核对选择器与页面结构变更。
  - JSON 字段缺失：增加默认值与容错逻辑。
- 调试步骤
  - 开启详细日志，记录请求与响应。
  - 使用测试夹具验证解析逻辑。
  - 逐步缩小范围，定位失败环节。

章节来源
- [tests/atcoder-adapter.test.mjs](file://tests/atcoder-adapter.test.mjs)
- [tests/fixtures/platforms/atcoder/history.ok.json](file://tests/fixtures/platforms/atcoder/history.ok.json)
- [tests/fixtures/platforms/atcoder/problems.ok.json](file://tests/fixtures/platforms/atcoder/problems.ok.json)
- [tests/fixtures/platforms/atcoder/submissions.ok.json](file://tests/fixtures/platforms/atcoder/submissions.ok.json)

## 结论
AtCoder 适配器通过契约驱动与分层设计，实现了稳定、可扩展的平台集成。结合速率限制、请求安全与重试机制，有效应对反爬与不稳定网络环境。领域服务确保数据一致性与可维护性。建议在后续迭代中持续优化缓存与增量同步策略，提升整体性能与可靠性。

[本节为总结，无需具体文件引用]

## 附录
- 测试用例
  - 适配器单元测试：覆盖用户资料、竞赛、问题集、提交记录的解析与转换。
  - 夹具数据：提供标准 JSON 与 HTML 样例，便于回归测试。
- 最佳实践
  - 严格遵循平台契约，避免硬编码。
  - 对第三方接口变更保持敏感，及时更新解析逻辑。
  - 完善监控与告警，及时发现异常。

章节来源
- [tests/atcoder-adapter.test.mjs](file://tests/atcoder-adapter.test.mjs)
- [tests/fixtures/platforms/atcoder/history.ok.json](file://tests/fixtures/platforms/atcoder/history.ok.json)
- [tests/fixtures/platforms/atcoder/problems.ok.json](file://tests/fixtures/platforms/atcoder/problems.ok.json)
- [tests/fixtures/platforms/atcoder/submissions.ok.json](file://tests/fixtures/platforms/atcoder/submissions.ok.json)