import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.join(
  here,
  "..",
  "src",
  "infrastructure",
  "database",
  "migrations",
  "001_initial.sql",
);

async function migrationSql() {
  return readFile(migrationPath, "utf8");
}

test("SQLite 初始迁移包含 V1 必需表和外键保护", async () => {
  const sql = await migrationSql();
  for (const table of [
    "app_settings",
    "favorite_contests",
    "cache_entries",
    "rating_points",
    "submissions",
  ]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  }
  assert.match(sql, /PRAGMA foreign_keys = ON/);
});

test("本地训练数据使用稳定复合主键保证重复同步幂等", async () => {
  const sql = await migrationSql();
  assert.match(sql, /PRIMARY KEY \(platform, contest_id\)/);
  assert.match(
    sql,
    /PRIMARY KEY \(platform, handle, occurred_at, contest_id\)/,
  );
  assert.match(sql, /PRIMARY KEY \(platform, handle, submission_id\)/);
});

test("初始迁移不包含破坏性删除或旧云端用户模型", async () => {
  const sql = await migrationSql();
  assert.doesNotMatch(sql, /DROP\s+(TABLE|DATABASE)/i);
  assert.doesNotMatch(sql, /visitor_session|watch_targets|user_slug/i);
});
