import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  SqliteCacheRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteCacheRepository.js");

class RecordingDatabase {
  rows = [];
  executeCalls = [];

  async select() {
    return this.rows;
  }

  async execute(query, bindValues) {
    this.executeCalls.push({ query, bindValues });
    return { rowsAffected: 2 };
  }
}

function cacheRow(expiresAt, payload = '{"value":1}') {
  return {
    cache_key: "contests:all",
    platform: null,
    payload_json: payload,
    synced_at: "2026-07-29T00:00:00.000Z",
    expires_at: expiresAt,
    schema_version: 1,
  };
}

test("缓存查找区分 missing、fresh 和 stale，stale 仍保留数据", async () => {
  const database = new RecordingDatabase();
  const repository = new SqliteCacheRepository(database);
  const now = new Date("2026-07-29T01:00:00.000Z");

  assert.deepEqual(await repository.get("missing", now), {
    state: "missing",
    record: null,
  });

  database.rows = [cacheRow("2026-07-29T02:00:00.000Z")];
  const fresh = await repository.get("contests:all", now);
  assert.equal(fresh.state, "fresh");
  assert.deepEqual(fresh.record.data, { value: 1 });

  database.rows = [cacheRow("2026-07-29T00:30:00.000Z")];
  const stale = await repository.get("contests:all", now);
  assert.equal(stale.state, "stale");
  assert.deepEqual(stale.record.data, { value: 1 });
});

test("损坏缓存按 missing 处理，不向业务层泄漏解析异常", async () => {
  const database = new RecordingDatabase();
  database.rows = [cacheRow("2026-07-29T02:00:00.000Z", "broken")];
  const result = await new SqliteCacheRepository(database).get("broken");
  assert.deepEqual(result, { state: "missing", record: null });
});

test("缓存 upsert 使用确定过期时间并校验 ttl/schema", async () => {
  const database = new RecordingDatabase();
  const repository = new SqliteCacheRepository(database);
  await repository.set({
    key: "rating:codeforces:fixture",
    platform: "codeforces",
    data: { current: 1200 },
    syncedAt: "2026-07-29T00:00:00.000Z",
    ttlMs: 60_000,
    schemaVersion: 1,
  });

  const call = database.executeCalls[0];
  assert.match(call.query, /ON CONFLICT\(cache_key\) DO UPDATE/);
  assert.equal(call.bindValues[4], "2026-07-29T00:01:00.000Z");
  await assert.rejects(
    () => repository.set({ key: "x", data: {}, ttlMs: 0, schemaVersion: 1 }),
    /ttlMs/,
  );
  await assert.rejects(
    () => repository.set({ key: "x", data: {}, ttlMs: 1, schemaVersion: 0 }),
    /schemaVersion/,
  );
});

test("过期清理返回实际受影响行数", async () => {
  const database = new RecordingDatabase();
  const repository = new SqliteCacheRepository(database);
  const count = await repository.removeExpired(
    new Date("2026-07-29T00:00:00.000Z"),
  );
  assert.equal(count, 2);
  assert.match(database.executeCalls[0].query, /expires_at < \$1/);
});
