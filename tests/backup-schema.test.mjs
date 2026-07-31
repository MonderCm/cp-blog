import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { BackupService } = require("../.test-dist/features/backup/service.js");
const { validateBackup } = require("../.test-dist/features/backup/schema.js");
const {
  DEFAULT_APP_SETTINGS,
} = require("../.test-dist/features/settings/model.js");

function validBackup() {
  return {
    schemaVersion: 1,
    exportedAt: "2026-07-29T00:00:00.000Z",
    settings: structuredClone(DEFAULT_APP_SETTINGS),
    favorites: [
      {
        id: "fixture-1",
        platform: "codeforces",
        name: "Fixture Round",
        startsAt: "2030-01-01T12:00:00.000Z",
        durationSeconds: 7200,
        url: "https://codeforces.com/contests/1",
        rated: true,
        note: "review",
        createdAt: "2026-07-29T00:00:00.000Z",
        updatedAt: "2026-07-29T00:00:00.000Z",
      },
    ],
  };
}

test("V1 备份通过严格校验并保留设置与收藏", () => {
  const result = validateBackup(validBackup());
  assert.equal(result.ok, true);
  assert.equal(result.value.schemaVersion, 1);
  assert.equal(result.value.favorites[0].platform, "codeforces");
});

test("未知版本、非 HTTPS URL 和损坏日期会整体拒绝", () => {
  const unknown = validBackup();
  unknown.schemaVersion = 2;
  assert.equal(validateBackup(unknown).ok, false);

  const unsafe = validBackup();
  unsafe.favorites[0].url = "http://example.com/contest";
  unsafe.favorites[0].startsAt = "not-a-date";
  const result = validateBackup(unsafe);
  assert.equal(result.ok, false);
  assert.equal(
    result.errors.some((error) => error.includes("https")),
    true,
  );
  assert.equal(
    result.errors.some((error) => error.includes("ISO date")),
    true,
  );
});

test("损坏 JSON 在任何 Repository 写入前被拒绝", async () => {
  let settingsWrites = 0;
  let favoriteWrites = 0;
  const service = new BackupService(
    {
      get: async () => structuredClone(DEFAULT_APP_SETTINGS),
      save: async () => {
        settingsWrites += 1;
      },
    },
    {
      list: async () => [],
      save: async () => {
        favoriteWrites += 1;
      },
      remove: async () => undefined,
    },
  );

  const validation = service.validateImport("not-json");
  assert.deepEqual(validation, {
    ok: false,
    errors: ["backup is not valid JSON"],
  });
  assert.equal(settingsWrites, 0);
  assert.equal(favoriteWrites, 0);
});

test("导出格式稳定，已验证导入才写入 Repository", async () => {
  const writes = [];
  const service = new BackupService(
    {
      get: async () => structuredClone(DEFAULT_APP_SETTINGS),
      save: async (settings) => writes.push(["settings", settings]),
    },
    {
      list: async () => validBackup().favorites,
      save: async (favorite) => writes.push(["favorite", favorite]),
      remove: async () => undefined,
    },
  );

  const exported = await service.exportToString(
    new Date("2026-07-29T01:00:00.000Z"),
  );
  assert.equal(exported.endsWith("\n"), true);
  const validation = service.validateImport(exported);
  assert.equal(validation.ok, true);
  await service.importValidated(validation.value);
  assert.deepEqual(
    writes.map(([kind]) => kind),
    ["settings", "favorite"],
  );
});
