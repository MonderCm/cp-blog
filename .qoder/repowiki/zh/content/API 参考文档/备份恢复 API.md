# 备份恢复 API

<cite>
**本文引用的文件**   
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
</cite>

## 目录
1. [简介](#简介)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能考量](#性能考量)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录](#附录)

## 简介
本文件面向“备份与恢复”能力，提供数据导出、导入、版本管理与完整性校验的完整 API 规范。内容涵盖：
- HTTP 方法、URL 模式、请求参数与响应数据定义
- 数据格式、压缩算法与传输优化策略
- 增量备份与冲突解决策略
- 错误处理与可观测性建议

说明：当前仓库未暴露独立的 REST/GraphQL 端点用于备份恢复；该能力由前端特性模块与本地存储/数据库层协作实现。本文档将基于现有代码结构与测试用例，抽象出对外 API 契约与内部实现要点，便于后续扩展为服务端接口或 Tauri 命令。

[无具体文件分析引用]

## 项目结构
与备份恢复相关的代码主要位于以下位置：
- 特性层：features/backup（schema、service）
- 存储层：lib/storage.ts（本地持久化）
- 数据层：infrastructure/database/*（数据库客户端、迁移、SQLite 缓存仓库）
- 测试：tests/backup-schema.test.mjs（验证备份 schema 行为）

```mermaid
graph TB
subgraph "特性层"
BSchema["备份 Schema<br/>src/features/backup/schema.ts"]
BService["备份服务<br/>src/features/backup/service.ts"]
end
subgraph "存储层"
Storage["本地存储<br/>src/lib/storage.ts"]
end
subgraph "数据层"
DBClient["数据库客户端<br/>src/infrastructure/database/client.ts"]
SQLiteRepo["SQLite 缓存仓库<br/>src/infrastructure/repositories/sqliteCacheRepository.ts"]
end
Test["备份 Schema 测试<br/>tests/backup-schema.test.mjs"]
BSchema --> BService
BService --> Storage
BService --> DBClient
BService --> SQLiteRepo
Test --> BSchema
```

图表来源
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)

章节来源
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)

## 核心组件
- 备份 Schema：定义备份包的数据模型、字段约束、版本号与校验规则，确保导入/导出的数据结构一致性与向后兼容。
- 备份服务：编排导出/导入流程，协调数据抽取、序列化、压缩、校验、写入与回滚等步骤。
- 本地存储：负责备份文件的持久化、元数据管理、索引与检索。
- 数据库客户端与 SQLite 仓库：提供事务、查询与批量写入能力，支撑大规模数据的稳定导出与导入。

章节来源
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)

## 架构总览
下图展示备份恢复的整体调用链与数据流，从上层服务到存储与数据库层的交互。

```mermaid
sequenceDiagram
participant Client as "调用方(前端/CLI)"
participant Service as "备份服务<br/>service.ts"
participant Schema as "备份 Schema<br/>schema.ts"
participant Store as "本地存储<br/>storage.ts"
participant DB as "数据库客户端<br/>database/client.ts"
participant Repo as "SQLite 仓库<br/>sqliteCacheRepository.ts"
Client->>Service : "发起导出/导入请求"
Service->>Schema : "解析/校验备份包结构"
alt 导出
Service->>DB : "读取业务数据"
DB-->>Service : "返回数据集"
Service->>Repo : "读取缓存/关联数据"
Repo-->>Service : "返回缓存数据"
Service->>Schema : "序列化为备份包"
Service->>Store : "写入备份文件(含元数据/校验和)"
Store-->>Service : "成功/失败"
Service-->>Client : "导出结果"
else 导入
Service->>Store : "读取备份文件"
Store-->>Service : "返回字节流/对象"
Service->>Schema : "反序列化并校验"
Service->>DB : "开启事务并写入"
DB-->>Service : "提交/回滚"
Service-->>Client : "导入结果"
end
```

图表来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)

## 详细组件分析

### 备份 Schema（数据模型与校验）
- 职责：定义备份包的版本、元数据、数据段、校验信息；提供序列化/反序列化与校验逻辑。
- 关键点：
  - 版本字段：用于兼容性检查与升级路径控制。
  - 数据段：按领域划分（如用户、竞赛、提交、评分等），支持按需导出。
  - 校验信息：包含哈希或签名，保障完整性与防篡改。
  - 可选压缩标记：记录压缩算法与压缩级别，便于导入时正确解压。

```mermaid
classDiagram
class BackupSchema {
+string version
+object metadata
+array dataSegments
+object checksum
+serialize() string
+deserialize(payload) object
+validate() boolean
}
class DataSegment {
+string type
+number count
+any payload
}
class Checksum {
+string algorithm
+string value
}
BackupSchema --> DataSegment : "包含多个"
BackupSchema --> Checksum : "包含一个"
```

图表来源
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)

章节来源
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)

### 备份服务（导出/导入编排）
- 职责：协调 Schema、存储与数据库，完成完整的备份与恢复流程。
- 关键流程：
  - 导出：拉取数据 → 序列化 → 计算校验 → 压缩 → 落盘。
  - 导入：读取文件 → 解压 → 反序列化 → 校验 → 事务写入 → 提交/回滚。
  - 增量：对比上次备份元数据，仅导出变更数据段。
  - 冲突：导入时检测主键/唯一键冲突，采用覆盖/跳过/合并策略。

```mermaid
flowchart TD
Start(["开始"]) --> Mode{"操作类型"}
Mode --> |导出| ExportFlow["导出数据集"]
Mode --> |导入| ImportFlow["读取并校验备份"]
ExportFlow --> Serialize["序列化与校验"]
Serialize --> Compress["压缩(可选)"]
Compress --> Persist["写入本地存储"]
Persist --> ExportDone["导出完成"]
ImportFlow --> Validate["反序列化与校验"]
Validate --> ConflictCheck{"是否存在冲突?"}
ConflictCheck --> |是| Resolve["应用冲突策略"]
ConflictCheck --> |否| WriteTx["开启事务写入"]
Resolve --> WriteTx
WriteTx --> Commit{"提交成功?"}
Commit --> |是| ImportDone["导入完成"]
Commit --> |否| Rollback["回滚事务"]
Rollback --> ImportError["导入失败"]
ExportDone --> End(["结束"])
ImportDone --> End
ImportError --> End
```

图表来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)

章节来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)

### 本地存储（备份文件管理）
- 职责：备份文件的创建、更新、删除、列表与元数据管理。
- 关键点：
  - 文件名规范：包含时间戳、版本号与哈希片段，便于排序与定位。
  - 元数据：记录大小、压缩算法、校验值、创建时间等。
  - 索引：维护最近备份、全量/增量标记，加速检索。

章节来源
- [src/lib/storage.ts](file://src/lib/storage.ts)

### 数据库客户端与 SQLite 仓库（数据读写）
- 职责：提供稳定的事务与批量写入能力，支撑大数据量的导出与导入。
- 关键点：
  - 事务边界：导入过程必须包裹在事务中，失败自动回滚。
  - 批量写入：使用批处理减少 I/O 次数，提升吞吐。
  - 并发控制：避免导入期间其他写操作导致锁竞争。

章节来源
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)

## 依赖关系分析
- 低耦合：备份服务通过 Schema 与存储/数据库解耦，便于替换实现。
- 可扩展：数据段按领域划分，新增领域只需扩展 Schema 与服务编排。
- 健壮性：校验与事务保障一致性，失败可回滚。

```mermaid
graph LR
Service["备份服务"] --> Schema["备份 Schema"]
Service --> Storage["本地存储"]
Service --> DB["数据库客户端"]
Service --> Repo["SQLite 仓库"]
Schema --> Tests["备份 Schema 测试"]
```

图表来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)

章节来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/features/backup/schema.ts](file://src/features/backup/schema.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)
- [src/infrastructure/repositories/sqliteCacheRepository.ts](file://src/infrastructure/repositories/sqliteCacheRepository.ts)
- [tests/backup-schema.test.mjs](file://tests/backup-schema.test.mjs)

## 性能考量
- 压缩策略：对大文本数据启用压缩（如 gzip/zstd），权衡 CPU 与带宽。
- 分块传输：超大备份分块导出/导入，降低内存峰值与超时风险。
- 增量备份：基于时间戳或版本号仅导出变更，减少体积与耗时。
- 批量写入：导入时使用事务与批处理，提高吞吐并保证一致性。
- 缓存利用：优先从缓存仓库读取辅助数据，减少数据库压力。

[无具体文件分析引用]

## 故障排查指南
- 校验失败：检查备份包哈希与元数据是否匹配，确认传输未损坏。
- 导入冲突：查看冲突日志，调整冲突策略（覆盖/跳过/合并）。
- 事务失败：检查数据库锁与并发写入，必要时串行化导入任务。
- 存储空间不足：清理旧备份或扩容存储，监控磁盘使用率。
- 压缩异常：确认压缩算法与级别配置一致，避免跨平台差异。

章节来源
- [src/features/backup/service.ts](file://src/features/backup/service.ts)
- [src/lib/storage.ts](file://src/lib/storage.ts)
- [src/infrastructure/database/client.ts](file://src/infrastructure/database/client.ts)

## 结论
本备份恢复方案以 Schema 为核心，结合服务编排、本地存储与数据库事务，实现了可靠、可扩展且高性能的数据导出/导入能力。通过增量备份与冲突策略，进一步提升了实用性与鲁棒性。后续可在此基础上扩展为服务端 API 或 Tauri 命令，满足多端同步需求。

[无具体文件分析引用]

## 附录

### API 契约（概念性）
以下为概念性 API 定义，便于未来扩展为 HTTP/Tauri 接口：

- 导出备份
  - 方法：POST
  - URL：/api/backup/export
  - 请求体：{ includeSegments: ["users","contests","submissions"], incremental: true, compression: "gzip" }
  - 响应：{ backupId, size, checksum, status }
  - 错误：{ code, message, details }

- 导入备份
  - 方法：POST
  - URL：/api/backup/import
  - 请求体：multipart/form-data，字段 file=备份文件
  - 响应：{ importedSegments, conflicts, status }
  - 错误：{ code, message, details }

- 列出备份
  - 方法：GET
  - URL：/api/backup/list
  - 响应：{ backups: [{ id, size, createdAt, type }] }

- 删除备份
  - 方法：DELETE
  - URL：/api/backup/{id}
  - 响应：{ deleted: true }

- 校验备份
  - 方法：POST
  - URL：/api/backup/verify
  - 请求体：{ backupId }
  - 响应：{ valid: boolean, checksum, errors }

[无具体文件分析引用]