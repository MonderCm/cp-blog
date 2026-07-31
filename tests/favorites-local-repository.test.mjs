import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  FAVORITES_KEY,
  LocalFavoritesRepository,
  normalizeFavoriteList,
} = require("../.test-dist/features/favorites/localFavoritesRepository.js");

function createFakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      map.set(key, String(value));
    },
    removeItem: (key) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (index) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  };
}

function contest(overrides = {}) {
  return {
    id: "1234",
    platform: "codeforces",
    name: "Codeforces Round 900",
    startsAt: "2026-08-01T12:00:00.000Z",
    durationSeconds: 7200,
    url: "https://codeforces.com/contests/1234",
    rated: true,
    ...overrides,
  };
}

test("空存储返回空收藏列表", async () => {
  const repository = new LocalFavoritesRepository(createFakeStorage());
  assert.deepEqual(await repository.list(), []);
});

test("损坏 JSON 与非数组内容回退为空列表", async () => {
  const corrupt = new LocalFavoritesRepository(
    createFakeStorage({ [FAVORITES_KEY]: "{not json" }),
  );
  assert.deepEqual(await corrupt.list(), []);

  const nonArray = new LocalFavoritesRepository(
    createFakeStorage({ [FAVORITES_KEY]: JSON.stringify({ a: 1 }) }),
  );
  assert.deepEqual(await nonArray.list(), []);
});

test("保存后可读回且按开始时间排序", async () => {
  const repository = new LocalFavoritesRepository(
    createFakeStorage(),
    () => "2026-07-29T00:00:00.000Z",
  );
  await repository.save({
    contest: contest({
      id: "later",
      startsAt: "2026-08-10T12:00:00.000Z",
    }),
  });
  await repository.save({
    contest: contest({
      id: "earlier",
      platform: "atcoder",
      startsAt: "2026-08-02T12:00:00.000Z",
      rated: null,
    }),
    note: "  记得报名  ",
  });

  const favorites = await repository.list();
  assert.equal(favorites.length, 2);
  assert.equal(favorites[0].id, "earlier");
  assert.equal(favorites[0].platform, "atcoder");
  assert.equal(favorites[0].rated, null);
  assert.equal(favorites[0].note, "记得报名");
  assert.equal(favorites[1].id, "later");
  assert.equal(favorites[0].createdAt, "2026-07-29T00:00:00.000Z");
});

test("同一平台同一比赛重复保存为更新且保留 createdAt", async () => {
  let now = "2026-07-29T00:00:00.000Z";
  const repository = new LocalFavoritesRepository(
    createFakeStorage(),
    () => now,
  );
  await repository.save({ contest: contest(), note: "第一版" });
  now = "2026-07-30T00:00:00.000Z";
  await repository.save({
    contest: contest({ name: "Codeforces Round 900 (Div. 1)" }),
    note: "第二版",
  });

  const favorites = await repository.list();
  assert.equal(favorites.length, 1);
  assert.equal(favorites[0].name, "Codeforces Round 900 (Div. 1)");
  assert.equal(favorites[0].note, "第二版");
  assert.equal(favorites[0].createdAt, "2026-07-29T00:00:00.000Z");
  assert.equal(favorites[0].updatedAt, "2026-07-30T00:00:00.000Z");
});

test("remove 只删除指定平台与比赛", async () => {
  const repository = new LocalFavoritesRepository(createFakeStorage());
  await repository.save({ contest: contest() });
  await repository.save({
    contest: contest({ platform: "nowcoder", id: "1234" }),
  });

  await repository.remove({ platform: "codeforces", contestId: "1234" });
  const favorites = await repository.list();
  assert.equal(favorites.length, 1);
  assert.equal(favorites[0].platform, "nowcoder");
});

test("normalizeFavoriteList 丢弃损坏记录并跨平台去重", () => {
  const valid = {
    ...contest(),
    note: "",
    createdAt: "2026-07-29T00:00:00.000Z",
    updatedAt: "2026-07-29T00:00:00.000Z",
  };
  const list = normalizeFavoriteList([
    valid,
    { ...valid },
    { ...valid, platform: "unknown-platform" },
    { ...valid, id: "" },
    { ...valid, startsAt: "not-a-date" },
    { ...valid, durationSeconds: "7200" },
    { ...valid, rated: "yes" },
    null,
    42,
    { ...valid, platform: "atcoder" },
  ]);
  assert.equal(list.length, 2);
  assert.deepEqual(
    list.map((item) => item.platform),
    ["atcoder", "codeforces"],
  );
});
