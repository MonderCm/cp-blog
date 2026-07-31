import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const settingsModel = require("../.test-dist/features/settings/model.js");
const {
  SqliteSettingsRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteSettingsRepository.js");

class MemoryDatabase {
  valueJson = null;
  executeCalls = [];

  async select() {
    return this.valueJson ? [{ value_json: this.valueJson }] : [];
  }

  async execute(query, bindValues) {
    this.executeCalls.push({ query, bindValues });
    this.valueJson = bindValues[1];
    return { rowsAffected: 1 };
  }
}

test("设置缺失或损坏时返回独立默认值", async () => {
  const database = new MemoryDatabase();
  const repository = new SqliteSettingsRepository(database);

  const first = await repository.get();
  first.platforms.codeforces.handle = "changed";
  const second = await repository.get();
  assert.equal(second.platforms.codeforces.handle, "");

  database.valueJson = "not-json";
  assert.deepEqual(await repository.get(), settingsModel.DEFAULT_APP_SETTINGS);
});

test("设置保存使用单键 upsert 并规范化 handle", async () => {
  const database = new MemoryDatabase();
  const repository = new SqliteSettingsRepository(database);
  const settings = structuredClone(settingsModel.DEFAULT_APP_SETTINGS);
  settings.platforms.codeforces.handle = "  fixture_cf_user  ";
  settings.contestLookaheadDays = 14;

  await repository.save(settings);
  assert.equal(database.executeCalls.length, 1);
  assert.match(database.executeCalls[0].query, /ON CONFLICT\(key\) DO UPDATE/);
  assert.equal(
    database.executeCalls[0].bindValues[0],
    settingsModel.SETTINGS_KEY,
  );

  const saved = JSON.parse(database.executeCalls[0].bindValues[1]);
  assert.equal(saved.platforms.codeforces.handle, "fixture_cf_user");
  assert.equal(saved.contestLookaheadDays, 14);
});

test("设置读取会修复非法枚举并保留明确禁用状态", async () => {
  const database = new MemoryDatabase();
  database.valueJson = JSON.stringify({
    schemaVersion: 1,
    contestLookaheadDays: 99,
    platforms: {
      codeforces: { enabled: false, handle: " fixture " },
      atcoder: { enabled: "yes", handle: 123 },
    },
  });

  const settings = await new SqliteSettingsRepository(database).get();
  assert.equal(settings.contestLookaheadDays, 7);
  assert.deepEqual(settings.platforms.codeforces, {
    enabled: false,
    handle: "fixture",
  });
  assert.deepEqual(settings.platforms.atcoder, { enabled: true, handle: "" });
  assert.deepEqual(settings.platforms.nowcoder, { enabled: true, handle: "" });
});
