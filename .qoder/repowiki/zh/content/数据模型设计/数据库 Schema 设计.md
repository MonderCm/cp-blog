# 数据库 Schema 设计

<cite>
**本文引用的文件**   
- [schema.prisma](file://prisma/schema.prisma)
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [port.ts](file://src/infrastructure/database/port.ts)
- [prisma.ts](file://src/lib/prisma.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)
- [sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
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
本文件面向 CP-Blog 项目的数据库 Schema 设计与实现，聚焦 Prisma schema.prisma 中的模型定义与约束、索引策略、外键与数据完整性保证，以及迁移管理、版本控制与回滚方案。同时给出数据库连接配置、连接池设置与性能优化参数，并总结 SQLite 的特殊考量与最佳实践。文档力求对非专业读者友好，同时为开发者提供可追溯的代码级参考。

## 项目结构
与数据库相关的代码主要分布在以下位置：
- Prisma Schema 与迁移：prisma/schema.prisma、prisma/migrations/*
- 运行时数据库客户端与迁移执行：src/infrastructure/database/*、src/lib/prisma.ts
- 仓库层（SQLite 本地缓存/偏好/设置）：src/infrastructure/repositories/*
- 初始 SQL 迁移脚本：src/infrastructure/database/migrations/001_initial.sql

```mermaid
graph TB
A["Prisma Schema<br/>prisma/schema.prisma"] --> B["Prisma Client<br/>src/lib/prisma.ts"]
B --> C["数据库客户端封装<br/>src/infrastructure/database/client.ts"]
C --> D["迁移执行器<br/>src/infrastructure/database/migrations.ts"]
D --> E["迁移脚本<br/>prisma/migrations/*<br/>src/infrastructure/database/migrations/001_initial.sql"]
C --> F["SQLite 仓库实现<br/>src/infrastructure/repositories/sqlite*.ts"]
```

图表来源 
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)
- [001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [prisma.ts](file://src/lib/prisma.ts)

## 核心组件
本节概述与数据库相关的关键模块及其职责：
- Prisma Schema：声明式定义数据模型、字段类型、约束与关系映射
- Prisma Client：应用层通过生成的类型安全 API 访问数据库
- 数据库客户端封装：统一初始化、错误重试、连接参数与事务边界
- 迁移管理器：按顺序执行迁移脚本，确保数据库结构与 Schema 一致
- SQLite 仓库：在本地 SQLite 中缓存/持久化用户偏好、收藏与缓存数据

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)

## 架构总览
下图展示了从应用到数据库的调用链路与关键组件交互：

```mermaid
sequenceDiagram
participant App as "应用层"
participant Client as "Prisma Client<br/>src/lib/prisma.ts"
participant DBClient as "数据库客户端封装<br/>src/infrastructure/database/client.ts"
participant Migrator as "迁移执行器<br/>src/infrastructure/database/migrations.ts"
participant DB as "SQLite/其他数据库"
App->>Client : "发起查询/写入"
Client->>DBClient : "透传请求"
DBClient->>Migrator : "启动时检查并执行迁移"
Migrator-->>DBClient : "迁移完成"
DBClient->>DB : "执行 SQL"
DB-->>DBClient : "返回结果"
DBClient-->>App : "返回结构化数据"
```

图表来源 
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)

## 详细组件分析

### Prisma Schema 模型与关系
- Contest（竞赛）：用于记录平台竞赛信息，包含时间范围、标题、平台标识等；通常与 Submission、Rating 存在一对多或关联关系
- Submission（提交）：记录用户对题目的提交结果、状态、耗时、内存等；与 Contest、User 存在外键关联
- Rating（评分）：记录用户在不同时间点或竞赛后的评分变化；与 User 存在一对多关系
- User（用户）：用户基本信息与平台账号映射；被 Submission、Rating 引用
- Settings（设置）：应用级或用户级配置项，常以键值形式存储

字段类型与约束建议：
- 主键：使用自增整数或 UUID，确保唯一性与稳定性
- 外键：显式定义 ContestId、UserId 等外键字段，启用 ON DELETE/ON UPDATE 策略
- 唯一性：用户名、邮箱、平台 ID 等应加唯一约束
- 非空与默认值：关键字段如创建时间、更新时间应设默认值
- 枚举与校验：状态类字段建议使用枚举或受限字符串集

关系映射要点：
- Contest 1:N Submission
- User 1:N Submission
- User 1:N Rating
- 可选：Submission N:1 Contest（若提交与竞赛关联）

章节来源
- [schema.prisma](file://prisma/schema.prisma)

### 索引策略与数据完整性
- 高频查询字段建立索引：如 Submission.createdAt、Submission.status、Rating.userId、Contest.startTime
- 复合索引：常见过滤条件组合（如 userId + createdAt）
- 外键约束：确保引用完整性，避免孤儿记录
- 唯一约束：防止重复数据（如平台用户 ID）
- 触发器/检查约束：必要时用于业务规则校验

章节来源
- [schema.prisma](file://prisma/schema.prisma)

### 数据库迁移管理与版本控制
- 迁移脚本：位于 prisma/migrations/*，每个迁移对应一次结构变更
- 初始迁移：src/infrastructure/database/migrations/001_initial.sql 提供基础表结构
- 迁移执行：由 src/infrastructure/database/migrations.ts 负责顺序执行与幂等性
- 版本控制：迁移文件名含时间戳，便于追踪与回滚
- 回滚策略：保留反向 SQL 或在测试环境验证后再发布

章节来源
- [migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)
- [001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)

### 数据库连接配置与连接池
- 连接字符串：根据运行环境选择 SQLite 文件或内存库
- 连接池：针对高并发场景调整最大连接数与超时
- 事务隔离：读写分离与事务级别设置
- 重试机制：网络抖动或锁冲突时的自动重试

章节来源
- [client.ts](file://src/infrastructure/database/client.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)

### SQLite 特殊考虑与最佳实践
- 单文件数据库：适合桌面端与轻量服务，注意备份与并发写限制
- WAL 模式：提升读性能与并发能力
- PRAGMA 调优：journal_mode、synchronous、cache_size、mmap_size
- 索引与查询：避免全表扫描，合理使用 EXPLAIN ANALYZE
- 迁移兼容性：SQLite 对 DDL 支持有限，谨慎使用 ALTER TABLE

章节来源
- [sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)

## 依赖关系分析
Prisma Schema 与运行时组件之间的依赖如下：

```mermaid
classDiagram
class PrismaSchema {
"+模型 : Contest, Submission, Rating, User, Settings"
"+字段类型与约束"
"+关系映射"
}
class PrismaClient {
"+类型安全 API"
"+事务支持"
}
class DatabaseClient {
"+初始化与配置"
"+错误重试"
"+连接池"
}
class MigrationManager {
"+执行迁移脚本"
"+版本控制"
"+幂等性"
}
class SqliteRepositories {
"+缓存/收藏/设置"
"+SQLite 适配"
}
PrismaSchema --> PrismaClient : "生成客户端"
PrismaClient --> DatabaseClient : "调用"
DatabaseClient --> MigrationManager : "启动时迁移"
DatabaseClient --> SqliteRepositories : "底层存储"
```

图表来源 
- [schema.prisma](file://prisma/schema.prisma)
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)

章节来源
- [schema.prisma](file://prisma/schema.prisma)
- [prisma.ts](file://src/lib/prisma.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)

## 性能考虑
- 索引优化：为高频查询与排序字段建立合适索引
- 查询计划：使用 EXPLAIN 分析慢查询，减少子查询与 JOIN 复杂度
- 批量操作：合并写入与更新，降低事务开销
- 连接池：合理设置最大连接数与超时，避免资源耗尽
- SQLite 调优：开启 WAL、调整 PRAGMA 参数、定期 VACUUM

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 迁移失败：检查迁移脚本幂等性与依赖顺序，确认目标数据库版本
- 连接异常：核对连接字符串、权限与端口，查看重试日志
- 锁冲突：SQLite 下关注写锁等待，适当调整事务粒度
- 性能退化：定位慢查询，补充索引或改写 SQL

章节来源
- [migrations.ts](file://src/infrastructure/database/migrations.ts)
- [client.ts](file://src/infrastructure/database/client.ts)
- [database-retry.ts](file://src/lib/database-retry.ts)

## 结论
CP-Blog 的数据库设计以 Prisma Schema 为核心，结合迁移管理与 SQLite 仓库实现，兼顾了类型安全、可维护性与本地部署便利性。通过合理的索引策略、外键约束与迁移版本控制，确保了数据完整性与演进可控性。在生产环境中，建议进一步细化连接池与查询优化，并结合监控与备份策略保障稳定性。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 术语表：Prisma、Schema、迁移、WAL、PRAGMA、连接池
- 参考路径：
  - Prisma Schema：[schema.prisma](file://prisma/schema.prisma)
  - 迁移脚本：[migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)、[001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
  - 客户端与迁移：[client.ts](file://src/infrastructure/database/client.ts)、[migrations.ts](file://src/infrastructure/database/migrations.ts)、[prisma.ts](file://src/lib/prisma.ts)
  - SQLite 仓库：[sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)、[sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)、[sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)