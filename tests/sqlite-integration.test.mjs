import assert from "node:assert/strict";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  SqliteSettingsRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteSettingsRepository.js");
const {
  SqliteFavoritesRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteFavoritesRepository.js");
const {
  SqliteCacheRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteCacheRepository.js");
const {
  DEFAULT_APP_SETTINGS,
} = require("../.test-dist/features/settings/model.js");

const here = path.dirname(fileURLToPath(import.meta.url));
const tempDirectory = path.join(here, ".tmp");
const databasePath = path.join(tempDirectory, "repository-integration.sqlite");
const migrationPath = path.join(
  here,
  "..",
  "src",
  "infrastructure",
  "database",
  "migrations",
  "001_initial.sql",
);

function toNodeSqliteParameters(query, bindValues) {
  const expanded = [];
  const normalizedQuery = query.replace(/\$(\d+)/g, (_, index) => {
    expanded.push(bindValues[Number(index) - 1]);
    return "?";
  });
  return { query: normalizedQuery, bindValues: expanded };
}

class NodeSqlitePort {
  constructor(database) {
    this.database = database;
  }

  async select(query, bindValues = []) {
    const normalized = toNodeSqliteParameters(query, bindValues);
    return this.database
      .prepare(normalized.query)
      .all(...normalized.bindValues);
  }

  async execute(query, bindValues = []) {
    const normalized = toNodeSqliteParameters(query, bindValues);
    const result = this.database
      .prepare(normalized.query)
      .run(...normalized.bindValues);
    return {
      rowsAffected: Number(result.changes),
      lastInsertId: Number(result.lastInsertRowid),
    };
  }
}

test("真实 SQLite 迁移与 Repository 数据在关闭重开后仍存在", async () => {
  await mkdir(tempDirectory, { recursive: true });
  await rm(databasePath, { force: true });
  const migrationSql = await readFile(migrationPath, "utf8");

  let database = new DatabaseSync(databasePath);
  database.exec(migrationSql);
  let port = new NodeSqlitePort(database);

  const settingsRepository = new SqliteSettingsRepository(port);
  const settings = structuredClone(DEFAULT_APP_SETTINGS);
  settings.platforms.codeforces.handle = "fixture_cf_user";
  settings.contestLookaheadDays = 14;
  await settingsRepository.save(settings);

  const favoritesRepository = new SqliteFavoritesRepository(port);
  await favoritesRepository.save({
    contest: {
      id: "fixture-round",
      platform: "codeforces",
      name: "Fixture Round",
      startsAt: "2030-01-01T12:00:00.000Z",
      durationSeconds: 7200,
      url: "https://codeforces.com/contests/1",
      rated: true,
    },
    note: "review",
  });

  const cacheRepository = new SqliteCacheRepository(port);
  await cacheRepository.set({
    key: "contests:all",
    data: [{ id: "fixture-round" }],
    syncedAt: "2026-07-29T00:00:00.000Z",
    ttlMs: 60_000,
    schemaVersion: 1,
  });
  database.close();

  database = new DatabaseSync(databasePath);
  port = new NodeSqlitePort(database);

  const persistedSettings = await new SqliteSettingsRepository(port).get();
  assert.equal(
    persistedSettings.platforms.codeforces.handle,
    "fixture_cf_user",
  );
  assert.equal(persistedSettings.contestLookaheadDays, 14);

  const persistedFavorites = await new SqliteFavoritesRepository(port).list();
  assert.equal(persistedFavorites.length, 1);
  assert.equal(persistedFavorites[0].note, "review");

  const persistedCache = await new SqliteCacheRepository(port).get(
    "contests:all",
    new Date("2026-07-29T00:00:30.000Z"),
  );
  assert.equal(persistedCache.state, "fresh");
  assert.deepEqual(persistedCache.record.data, [{ id: "fixture-round" }]);

  const tableCount = database
    .prepare(
      "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name IN ('app_settings', 'favorite_contests', 'cache_entries', 'rating_points', 'submissions')",
    )
    .get();
  assert.equal(Number(tableCount.count), 5);
  database.close();

  await rm(databasePath, { force: true });
});
