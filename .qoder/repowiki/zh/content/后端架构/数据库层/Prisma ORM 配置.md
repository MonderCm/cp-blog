# Prisma ORM 配置

<cite>
**本文档引用的文件**   
- [schema.prisma](file://prisma/schema.prisma)
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)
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
本文件面向 CP-Blog 的 Prisma ORM 配置，系统性说明 Prisma Schema 模型定义、字段类型与约束、关系映射；Prisma Client 初始化与连接管理（连接字符串、连接池、错误处理）；数据库连接生命周期、事务处理与查询优化策略；以及模型验证规则、数据迁移版本管理与环境配置。文档同时提供常用查询模式、关联查询与聚合操作的示例路径，帮助读者快速上手并安全扩展。

## 项目结构
CP-Blog 将 Prisma 相关代码集中在 prisma 与 src/infrastructure/database 两个区域：
- prisma/schema.prisma：Prisma 数据模型与数据库连接配置
- prisma/migrations：数据库迁移脚本与版本管理
- src/infrastructure/database：数据库客户端封装、迁移执行、端口抽象等基础设施
- src/lib/prisma.ts：Prisma Client 实例化与导出
- src/lib/database-retry.ts、src/lib/database-availability.ts：重试与可用性检测工具

```mermaid
graph TB
subgraph "Prisma 配置"
S["schema.prisma"]
M["migrations/*"]
end
subgraph "数据库基础设施"
C["client.ts"]
P["port.ts"]
MG["migrations.ts"]
end
subgraph "应用层"
PR["lib/prisma.ts"]
R["lib/database-retry.ts"]
AV["lib/database-availability.ts"]
end
S --> C
M --> MG
C --> PR
P --> C
R --> PR
AV --> PR
```

图表来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

## 核心组件
- Prisma Schema：集中定义数据模型、字段类型、索引与关系，是数据库结构的唯一真实来源。
- Prisma Client：应用通过该客户端访问数据库，支持类型安全的查询、事务与中间件。
- 数据库客户端封装：统一连接参数、连接池、日志与错误处理。
- 迁移管理：以迁移脚本驱动数据库结构演进，保证版本一致性。
- 可用性与重试：在连接失败或瞬时错误时进行重试与降级，提升稳定性。

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

## 架构总览
下图展示了从应用到数据库的调用链路，包括 Prisma Client、连接管理与迁移执行的关键交互。

```mermaid
sequenceDiagram
participant App as "应用模块"
participant LibPrisma as "lib/prisma.ts"
participant DBClient as "infrastructure/database/client.ts"
participant Port as "infrastructure/database/port.ts"
participant Migrator as "infrastructure/database/migrations.ts"
participant DB as "数据库"
App->>LibPrisma : "获取 Prisma 客户端实例"
LibPrisma->>DBClient : "初始化连接(连接串/池/日志)"
DBClient->>Port : "解析端口与协议"
LibPrisma-->>App : "返回类型安全的客户端"
App->>Migrator : "运行/检查迁移"
Migrator->>DB : "执行迁移 SQL"
App->>LibPrisma : "发起查询/事务"
LibPrisma->>DB : "发送 SQL"
DB-->>LibPrisma : "返回结果"
LibPrisma-->>App : "返回强类型数据"
```

图表来源
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)

## 详细组件分析

### Prisma Schema 模型与关系
- 模型结构：在 schema.prisma 中声明所有实体（如用户、竞赛、提交、收藏、设置等），每个模型包含主键、唯一约束、索引与时间戳字段。
- 字段类型：使用 Prisma 内置类型（如 String、Int、Boolean、DateTime、Json 等），并结合 @default、@updatedAt 等属性。
- 关系映射：通过多对一、一对多、多对多关系描述实体间关联，确保外键一致性与查询效率。
- 约束条件：利用 @unique、@id、@relation 等注解实现完整性约束与引用一致性。

```mermaid
erDiagram
USER {
uuid id PK
string username UK
datetime created_at
datetime updated_at
}
CONTEST {
uuid id PK
string platform_id
string contest_id
datetime start_time
datetime end_time
}
SUBMISSION {
uuid id PK
uuid user_id FK
uuid contest_id FK
int result_code
datetime submitted_at
}
FAVORITE {
uuid id PK
uuid user_id FK
uuid target_id
string target_type
}
SETTINGS {
uuid id PK
string key UK
json value
datetime updated_at
}
USER ||--o{ SUBMISSION : "拥有"
CONTEST ||--o{ SUBMISSION : "包含"
USER ||--o{ FAVORITE : "收藏"
USER ||--o{ SETTINGS : "配置"
```

图表来源
- [schema.prisma](file://prisma/schema.prisma)

章节来源
- [schema.prisma](file://prisma/schema.prisma)

### Prisma Client 初始化与连接配置
- 连接字符串：从环境变量读取数据库 URL，支持 SQLite、PostgreSQL、MySQL 等驱动。
- 连接池：根据部署环境配置最大连接数、超时与空闲回收策略。
- 日志与调试：在生产关闭冗余日志，在开发开启 SQL 日志便于诊断。
- 错误处理：捕获连接失败、权限不足、锁冲突等异常，结合重试机制恢复。

```mermaid
flowchart TD
Start(["启动"]) --> ReadEnv["读取环境变量<br/>DATABASE_URL, 连接池参数"]
ReadEnv --> Validate{"连接串有效?"}
Validate --> |否| Error["抛出配置错误"]
Validate --> |是| InitPool["初始化连接池"]
InitPool --> HealthCheck["健康检查/可用性探测"]
HealthCheck --> Ready{"可用?"}
Ready --> |否| Retry["指数退避重试"]
Retry --> HealthCheck
Ready --> |是| ExportClient["导出 Prisma 客户端"]
ExportClient --> End(["就绪"])
```

图表来源
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)

章节来源
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)

### 数据库连接管理与事务处理
- 连接管理：单例模式维护 Prisma 客户端，避免重复创建连接；按请求上下文复用连接。
- 事务处理：使用 Prisma 的事务 API 保证多步操作原子性；支持嵌套事务与回滚策略。
- 资源释放：在进程退出或测试结束时主动断开连接，防止句柄泄漏。

```mermaid
sequenceDiagram
participant Handler as "API 处理器"
participant Tx as "Prisma 事务"
participant DB as "数据库"
Handler->>Tx : "开始事务"
Tx->>DB : "写入用户信息"
Tx->>DB : "更新评分历史"
Tx->>DB : "记录提交统计"
DB-->>Tx : "成功"
Tx-->>Handler : "提交事务"
Handler-->>Handler : "返回响应"
```

图表来源
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)

章节来源
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)

### 数据迁移版本管理
- 迁移脚本：位于 prisma/migrations，每次变更生成独立迁移文件，确保可追溯。
- 执行流程：应用启动时检查并执行未应用的迁移，保证结构与 schema 一致。
- 回滚策略：保留历史迁移以便回滚，配合 CI/CD 进行自动化校验。

```mermaid
flowchart TD
A["读取 migrations 目录"] --> B["对比已应用版本"]
B --> C{"存在未应用迁移?"}
C --> |否| D["跳过迁移"]
C --> |是| E["顺序执行迁移 SQL"]
E --> F["记录已应用版本"]
F --> G["完成"]
```

图表来源
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

章节来源
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

### 端口抽象与环境配置
- 端口抽象：port.ts 定义数据库端口与协议解析逻辑，屏蔽不同驱动差异。
- 环境配置：通过环境变量注入数据库地址、端口、用户名、密码与 SSL 选项。
- 安全建议：生产环境启用加密连接与最小权限账户。

章节来源
- [port.ts](file://src/infrastructure/database/port.ts)

### 常用查询模式、关联查询与聚合操作示例路径
- 基础 CRUD：按主键查找、分页列表、条件过滤、批量更新。
- 关联查询：使用 include/relate 加载用户-提交-竞赛的多级关联。
- 聚合操作：计数、求和、分组统计（如按平台统计提交成功率）。
- 示例参考路径（不展示具体代码内容）：
  - 用户与提交关联查询：[src/features/submissions/useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
  - 竞赛视图与统计：[src/features/contests/contestView.ts](file://src/features/contests/contestView.ts)
  - 收藏仓库操作：[src/features/favorites/repository.ts](file://src/features/favorites/repository.ts)
  - 设置仓库操作：[src/features/settings/repository.ts](file://src/features/settings/repository.ts)

章节来源
- [useSubmissions.ts](file://src/features/submissions/useSubmissions.ts)
- [contestView.ts](file://src/features/contests/contestView.ts)
- [repository.ts](file://src/features/favorites/repository.ts)
- [repository.ts](file://src/features/settings/repository.ts)

## 依赖关系分析
Prisma 配置与应用层的依赖关系如下：

```mermaid
graph LR
Schema["schema.prisma"] --> Client["client.ts"]
Client --> PrismaLib["lib/prisma.ts"]
PrismaLib --> App["应用模块"]
Migrations["migrations.ts"] --> DB["数据库"]
Port["port.ts"] --> Client
Retry["database-retry.ts"] --> PrismaLib
Availability["database-availability.ts"] --> PrismaLib
```

图表来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

## 性能考虑
- 连接池调优：根据并发量调整最大连接数与超时，避免连接耗尽。
- 查询优化：合理使用索引、避免 N+1 查询，使用 include 预加载关联。
- 事务粒度：缩小事务范围，减少锁竞争与死锁概率。
- 缓存策略：热点数据使用本地或分布式缓存，降低数据库压力。
- 日志与监控：生产关闭详细 SQL 日志，启用慢查询监控与告警。

## 故障排查指南
- 连接失败：检查 DATABASE_URL 是否正确、网络可达性与防火墙策略。
- 权限问题：确认数据库用户具备必要权限（DDL/DML）。
- 迁移冲突：核对迁移版本与 schema 一致性，必要时清理脏状态后重跑。
- 事务超时：扩大事务超时阈值或拆分大事务为小批次。
- 重试与降级：结合 database-retry.ts 与 database-availability.ts 进行自动重试与健康检查。

章节来源
- [database-retry.ts](file://src/lib/database-retry.ts)
- [database-availability.ts](file://src/lib/database-availability.ts)

## 结论
通过统一的 Prisma Schema、稳定的 Client 初始化与迁移管理，CP-Blog 实现了类型安全、可维护且高性能的数据访问层。配合连接池、事务与重试机制，系统具备良好的可扩展性与鲁棒性。建议在后续迭代中持续优化查询与索引，完善监控与告警，保障线上稳定性。

## 附录
- 环境变量清单：DATABASE_URL、连接池大小、超时、SSL 开关等。
- 迁移命令：本地开发与 CI/CD 中的迁移执行与回滚步骤。
- 最佳实践：命名规范、索引设计、事务边界与错误码约定。