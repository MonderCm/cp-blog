import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  SqliteFavoritesRepository,
} = require("../.test-dist/infrastructure/repositories/sqliteFavoritesRepository.js");

class RecordingDatabase {
  rows = [];
  executeCalls = [];

  async select(query) {
    this.selectQuery = query;
    return this.rows;
  }

  async execute(query, bindValues) {
    this.executeCalls.push({ query, bindValues });
    return { rowsAffected: 1 };
  }
}

const contest = {
  id: "fixture-100",
  platform: "atcoder",
  name: "Fixture Contest",
  startsAt: "2030-01-05T12:00:00.000Z",
  durationSeconds: 6000,
  url: "https://atcoder.jp/contests/fixture-100",
  rated: true,
};

test("收藏写入按平台与比赛 ID upsert 并规范化备注", async () => {
  const database = new RecordingDatabase();
  const repository = new SqliteFavoritesRepository(database);
  await repository.save({ contest, note: "  review later  " });

  assert.equal(database.executeCalls.length, 1);
  const call = database.executeCalls[0];
  assert.match(call.query, /ON CONFLICT\(platform, contest_id\) DO UPDATE/);
  assert.deepEqual(call.bindValues.slice(0, 8), [
    "atcoder",
    "fixture-100",
    "Fixture Contest",
    "2030-01-05T12:00:00.000Z",
    6000,
    "https://atcoder.jp/contests/fixture-100",
    1,
    "review later",
  ]);
});

test("收藏读取按开赛时间排序并恢复 nullable rated", async () => {
  const database = new RecordingDatabase();
  database.rows = [
    {
      platform: "nowcoder",
      contest_id: "fixture-200",
      name: "Fixture NowCoder Contest",
      starts_at: "2030-02-01T11:00:00.000Z",
      duration_seconds: 7200,
      url: "https://ac.nowcoder.com/acm/contest/200",
      rated: null,
      note: "",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-02T00:00:00.000Z",
    },
  ];

  const result = await new SqliteFavoritesRepository(database).list();
  assert.match(database.selectQuery, /ORDER BY starts_at ASC/);
  assert.equal(result[0].id, "fixture-200");
  assert.equal(result[0].rated, null);
  assert.equal(result[0].createdAt, "2026-01-01T00:00:00.000Z");
});

test("删除收藏必须同时限定平台和比赛 ID", async () => {
  const database = new RecordingDatabase();
  const repository = new SqliteFavoritesRepository(database);
  await repository.remove({ platform: "codeforces", contestId: "1234" });

  const call = database.executeCalls[0];
  assert.match(call.query, /WHERE platform = \$1 AND contest_id = \$2/);
  assert.deepEqual(call.bindValues, ["codeforces", "1234"]);
});
