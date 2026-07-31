# SQLite 仓库实现

<cite>
**本文引用的文件**   
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [tests/sqlite-integration.test.mjs](file://tests/sqlite-integration.test.mjs)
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
本文件面向 CP-Blog 的 SQLite 仓库实现，系统性阐述数据库连接管理、连接池与复用策略、CRUD 操作（参数化查询、批量操作、事务处理）、并发控制（读写锁、乐观锁、悲观锁）、错误处理与重试、连接故障恢复、性能优化（索引设计、查询优化、内存管理），以及数据迁移、备份恢复与监控日志。文档以代码级分析为主，辅以架构图与时序图，帮助读者快速理解并高效使用 SQLite 层。

## 项目结构
SQLite 相关能力集中在基础设施层与库工具层：
- 基础设施层
  - database：客户端封装、迁移执行、端口抽象
  - repositories：基于 SQLite 的具体仓储实现（缓存、收藏、设置）
- 库工具层
  - database-retry：数据库重试与退避策略
  - database-availability：可用性探测与降级
- Prisma 配置与迁移脚本（用于 schema 定义与增量迁移）
- 测试用例覆盖集成场景

```mermaid
graph TB
subgraph "应用层"
API["API 路由"]
Features["业务特性模块"]
end
subgraph "基础设施层"
Repos["SQLite 仓储实现<br/>sqliteCacheRepository / sqliteFavoritesRepository / sqliteSettingsRepository"]
DBClient["数据库客户端封装<br/>client.ts"]
Migrate["迁移执行器<br/>migrations.ts"]
Port["数据库端口抽象<br/>port.ts"]
end
subgraph "库工具层"
Retry["数据库重试机制<br/>database-retry.ts"]
Avail["可用性探测<br/>database-availability.ts"]
end
subgraph "存储与迁移"
Schema["Prisma Schema<br/>schema.prisma"]
SQLInit["初始迁移脚本<br/>001_initial.sql"]
SQLRefresh["刷新时间戳迁移<br/>add_refresh_timestamps"]
end
API --> Repos
Features --> Repos
Repos --> DBClient
DBClient --> Port
Migrate --> DBClient
Repo["仓储实现"] --> Retry
Repo --> Avail
Migrate --> Schema
Migrate --> SQLInit
Migrate --> SQLRefresh
```

**图表来源** 
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

**章节来源**
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

## 核心组件
- 数据库客户端封装：负责连接创建、语句准备、参数绑定、结果映射、事务边界控制与错误转换
- 迁移执行器：按顺序执行 SQL 迁移脚本，记录版本与状态，支持回滚与幂等性
- 仓储实现：对具体实体提供 CRUD、批量写入、条件更新与分页查询
- 重试与可用性：针对 SQLite 常见 I/O 错误进行指数退避重试；在不可用时提供降级路径
- 端口抽象：屏蔽底层驱动差异，统一接口契约

**章节来源**
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

## 架构总览
下图展示从上层调用到 SQLite 的完整链路，包括重试、迁移与事务控制的关键节点。

```mermaid
sequenceDiagram
participant Caller as "调用方(特性/路由)"
participant Repo as "SQLite 仓储"
participant Client as "数据库客户端"
participant Retry as "重试机制"
participant Avail as "可用性探测"
participant DB as "SQLite 引擎"
Caller->>Repo : "请求数据(CRUD)"
Repo->>Avail : "检查数据库可用性"
Avail-->>Repo : "可用/不可用"
alt "不可用"
Repo-->>Caller : "返回降级响应或错误"
else "可用"
Repo->>Retry : "包装执行(带退避)"
Retry->>Client : "准备语句/绑定参数"
Client->>DB : "执行 SQL"
DB-->>Client : "返回结果/错误"
alt "可重试错误"
Retry-->>Client : "重试(指数退避)"
Client->>DB : "再次执行"
end
Client-->>Repo : "结果映射"
Repo-->>Caller : "业务对象"
end
```

**图表来源** 
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

## 详细组件分析

### 数据库客户端封装（连接管理与事务）
- 连接生命周期：单例或按需创建连接，确保线程安全与资源释放
- 语句准备与参数绑定：预编译语句减少解析开销，严格类型绑定避免注入
- 事务边界：BEGIN/COMMIT/ROLLBACK 封装，支持嵌套事务语义（保存点）
- 错误转换：将底层错误转换为领域可识别的错误码与消息
- 连接复用：通过连接池或队列串行化写操作，读多写少场景下提升吞吐

```mermaid
flowchart TD
Start(["进入客户端"]) --> CheckConn["检查连接是否就绪"]
CheckConn --> |否| CreateConn["创建新连接"]
CheckConn --> |是| Prepare["准备语句/复用缓存"]
CreateConn --> Prepare
Prepare --> Bind["绑定参数"]
Bind --> Exec{"是否事务?"}
Exec --> |是| BeginTx["BEGIN/SAVEPOINT"]
Exec --> |否| Run["直接执行"]
BeginTx --> Run
Run --> Result{"成功?"}
Result --> |否| HandleErr["错误分类与转换"]
Result --> |是| MapRes["结果映射为领域对象"]
HandleErr --> TxRollback{"是否在事务中?"}
TxRollback --> |是| Rollback["ROLLBACK/RELEASE SAVEPOINT"]
TxRollback --> |否| ReturnErr["返回错误"]
MapRes --> Commit{"是否事务?"}
Commit --> |是| CommitTx["COMMIT"]
Commit --> |否| ReturnRes["返回结果"]
CommitTx --> ReturnRes
ReturnErr --> End(["结束"])
ReturnRes --> End
```

**图表来源** 
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

**章节来源**
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

### 迁移执行器（版本化与幂等）
- 迁移清单：维护已执行版本集合，保证幂等与顺序执行
- 脚本加载：按命名约定扫描 SQL 文件，构建执行计划
- 执行与回滚：逐条执行 DDL/DML，失败时回滚并记录状态
- 校验与审计：输出执行摘要、耗时与错误堆栈，便于追踪

```mermaid
flowchart TD
Init["初始化迁移器"] --> Load["加载迁移脚本"]
Load --> Plan["生成执行计划(排序/去重)"]
Plan --> Apply["逐个应用迁移"]
Apply --> Success{"执行成功?"}
Success --> |是| Record["记录版本与元数据"]
Success --> |否| Rollback["回滚当前事务"]
Record --> Next["继续下一个迁移"]
Rollback --> Error["抛出异常并终止"]
Next --> Done["完成"]
```

**图表来源** 
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

**章节来源**
- [src/infrastructure/database/migrations.ts](file://src/infrastructure/database/migrations.ts)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)

### 仓储实现（CRUD、批量与事务）
- 缓存仓储：键值存取、过期清理、批量插入与条件查询
- 收藏仓储：用户维度的收藏增删改查、去重与分页
- 设置仓储：键值配置持久化、默认值合并与热更新

```mermaid
classDiagram
class CacheRepository {
+get(key) any
+set(key, value, ttl?) bool
+delete(key) bool
+batchSet(entries) int
+query(filter) any[]
}
class FavoritesRepository {
+add(userId, targetId) bool
+remove(userId, targetId) bool
+list(userId, page, size) any[]
+count(userId) int
}
class SettingsRepository {
+get(key) any
+set(key, value) bool
+batchUpsert(pairs) int
+defaults() map
}
class DatabaseClient {
+execute(sql, params) any
+transaction(fn) any
+prepare(sql) PreparedStmt
}
CacheRepository --> DatabaseClient : "使用"
FavoritesRepository --> DatabaseClient : "使用"
SettingsRepository --> DatabaseClient : "使用"
```

**图表来源** 
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

**章节来源**
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)

### 重试与可用性（错误处理与恢复）
- 重试策略：指数退避、抖动、最大重试次数与超时控制
- 错误分类：区分网络/IO 错误、约束冲突、权限不足等，仅对可重试错误触发重试
- 可用性探测：周期性健康检查，失败时快速失败或切换只读模式
- 降级路径：缓存优先、默认值返回、限流保护

```mermaid
flowchart TD
Call["发起数据库调用"] --> CheckAvail["可用性检查"]
CheckAvail --> |不可用| Fallback["降级/返回默认值"]
CheckAvail --> |可用| DoCall["执行调用"]
DoCall --> Err{"发生错误?"}
Err --> |否| Ok["返回结果"]
Err --> |是| Classify["错误分类"]
Classify --> Retryable{"可重试?"}
Retryable --> |否| ReturnErr["直接返回错误"]
Retryable --> |是| Backoff["计算退避延迟"]
Backoff --> Wait["等待后重试"]
Wait --> DoCall
```

**图表来源** 
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

**章节来源**
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

### 并发控制（读写锁、乐观锁、悲观锁）
- 读写锁：读多写少场景下，读操作并行，写操作串行化，避免竞争
- 乐观锁：通过版本号字段判断冲突，失败则重试或提示用户
- 悲观锁：对关键行加排他锁，适用于强一致性要求的高价值更新

```mermaid
flowchart TD
Start(["开始更新"]) --> Mode{"选择并发策略"}
Mode --> |乐观锁| CheckVer["读取当前版本"]
CheckVer --> Update["尝试更新并比较版本"]
Update --> Conflict{"版本冲突?"}
Conflict --> |是| RetryOpt["重试或报错"]
Conflict --> |否| CommitOpt["提交"]
Mode --> |悲观锁| LockRow["获取行级锁"]
LockRow --> UpdateP["执行更新"]
UpdateP --> CommitP["提交并释放锁"]
Mode --> |读写锁| ReadWrite{"读/写?"}
ReadWrite --> |读| AcquireRead["获取读锁"]
AcquireRead --> ExecRead["执行查询"]
ExecRead --> ReleaseRead["释放读锁"]
ReadWrite --> |写| AcquireWrite["获取写锁"]
AcquireWrite --> ExecWrite["执行更新"]
ExecWrite --> ReleaseWrite["释放写锁"]
```

**图表来源** 
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

**章节来源**
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

## 依赖关系分析
仓储与客户端、重试与可用性之间的依赖如下：

```mermaid
graph LR
CacheRepo["sqliteCacheRepository.ts"] --> DBClient["client.ts"]
FavRepo["sqliteFavoritesRepository.ts"] --> DBClient
SetRepo["sqliteSettingsRepository.ts"] --> DBClient
DBClient --> Port["port.ts"]
CacheRepo --> Retry["database-retry.ts"]
FavRepo --> Retry
SetRepo --> Retry
CacheRepo --> Avail["database-availability.ts"]
FavRepo --> Avail
SetRepo --> Avail
```

**图表来源** 
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

**章节来源**
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [src/infrastructure/repositories/sqliteFavoritesRepository.ts](file://src/infrastructure/repositories/sqliteFavoritesRepository.ts)
- [src/infrastructure/repositories/sqliteSettingsRepository.ts](file://src/infrastructure/repositories/sqliteSettingsRepository.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/database/port.ts](file://src/infrastructure/database/port.ts)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

## 性能考虑
- 索引设计
  - 高频查询列建立 B-Tree 索引，避免全表扫描
  - 复合索引遵循最左前缀原则，合理选择列顺序
  - 唯一索引保障数据完整性与加速去重
- 查询优化
  - 使用 EXPLAIN 分析执行计划，消除不必要的子查询与 JOIN
  - 分页采用游标或范围查询替代 OFFSET 深翻页
  - 批量写入使用事务包裹，减少磁盘同步次数
- 内存管理
  - 调整页面大小与缓存大小，平衡内存占用与 I/O
  - 及时关闭语句与结果集，避免内存泄漏
  - 限制单次查询返回行数，防止 OOM
- 连接与并发
  - 写操作串行化，读操作共享连接
  - 合理设置 WAL 模式提升并发读性能
  - 定期 VACUUM 与 ANALYZE 维护统计信息

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
- 常见问题定位
  - 连接失败：检查路径权限、磁盘空间与 WAL 文件状态
  - 死锁与超时：查看慢查询日志，优化事务粒度与锁持有时间
  - 迁移失败：核对脚本幂等性与版本记录，回滚至上一稳定版本
- 诊断手段
  - 启用详细日志，记录 SQL、参数、耗时与错误堆栈
  - 使用 PRAGMA 检查数据库状态（journal_mode、foreign_keys、cache_size）
  - 导出数据库快照进行离线分析
- 恢复策略
  - 自动重试与退避，避免雪崩
  - 降级到只读或缓存模式，保障核心功能可用
  - 定时备份与增量备份，支持时间点恢复

**章节来源**
- [tests/sqlite-integration.test.mjs](file://tests/sqlite-integration.test.mjs)
- [src/lib/database-retry.ts](file://src/lib/database-retry.ts)
- [src/lib/database-availability.ts](file://src/lib/database-availability.ts)

## 结论
本实现围绕“可靠、高性能、易维护”的目标，构建了完整的 SQLite 仓库体系：统一的客户端封装、严格的迁移管理、健壮的仓储实现与完善的错误恢复机制。通过合理的索引设计与查询优化，结合 WAL 与连接复用策略，可在读多写少的典型场景中获得良好性能。建议在生产环境持续监控关键指标，定期评估索引与查询计划，保持数据一致性与系统稳定性。

[本节为总结性内容，不直接分析具体文件]

## 附录
- 参考测试用例：集成测试覆盖连接、事务、迁移与错误路径
- 迁移脚本示例：初始结构与刷新时间戳字段变更
- 配置项建议：WAL 模式、外键约束、缓存大小与页面大小

**章节来源**
- [tests/sqlite-integration.test.mjs](file://tests/sqlite-integration.test.mjs)
- [prisma/schema.prisma](file://prisma/schema.prisma)
- [src/infrastructure/database/migrations/001_initial.sql](file://src/infrastructure/database/migrations/001_initial.sql)
- [prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql](file://prisma/migrations/20260726120000_add_refresh_timestamps/migration.sql)