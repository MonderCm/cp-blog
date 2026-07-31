import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  CONTEST_CACHE_KEY,
  applyCacheFallback,
  loadContestCache,
  normalizeCachedContestSync,
  saveContestCache,
} = require("../.test-dist/features/contests/contestCache.js");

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

function syncResult(overrides = {}) {
  return {
    syncedAt: "2026-07-29T03:00:00.000Z",
    contests: [contest()],
    platforms: [],
    hasAnySuccess: true,
    hasFailure: false,
    ...overrides,
  };
}

test("成功同步会写入缓存且能读回", () => {
  const storage = createFakeStorage();
  saveContestCache(storage, syncResult());

  const cached = loadContestCache(storage);
  assert.notEqual(cached, null);
  assert.equal(cached.syncedAt, "2026-07-29T03:00:00.000Z");
  assert.equal(cached.contests.length, 1);
  assert.equal(cached.contests[0].id, "1234");
});

test("无任何成功的同步不写缓存", () => {
  const storage = createFakeStorage();
  saveContestCache(
    storage,
    syncResult({ hasAnySuccess: false, hasFailure: true, contests: [] }),
  );
  assert.equal(storage.getItem(CONTEST_CACHE_KEY), null);
});

test("损坏 JSON 与非法结构按缓存缺失处理", () => {
  assert.equal(
    loadContestCache(createFakeStorage({ [CONTEST_CACHE_KEY]: "{broken" })),
    null,
  );
  assert.equal(
    loadContestCache(
      createFakeStorage({
        [CONTEST_CACHE_KEY]: JSON.stringify({ syncedAt: "bad", contests: [] }),
      }),
    ),
    null,
  );
  assert.equal(
    normalizeCachedContestSync({
      syncedAt: "2026-07-29T03:00:00.000Z",
      contests: [{ id: "", platform: "codeforces" }],
    }),
    null,
  );
  assert.equal(
    normalizeCachedContestSync({
      syncedAt: "2026-07-29T03:00:00.000Z",
      contests: [contest({ platform: "not-a-platform" })],
    }),
    null,
  );
});

test("全量失败时回退缓存并标记 fromCache", () => {
  const cached = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    contests: [contest({ id: "cached" })],
  };
  const failed = syncResult({
    hasAnySuccess: false,
    hasFailure: true,
    contests: [],
  });

  const view = applyCacheFallback(failed, cached);
  assert.equal(view.fromCache, true);
  assert.equal(view.cachedSyncedAt, "2026-07-28T00:00:00.000Z");
  assert.equal(view.contests.length, 1);
  assert.equal(view.contests[0].id, "cached");
  assert.equal(view.hasFailure, true);
});

test("部分成功时使用新结果而不是缓存", () => {
  const cached = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    contests: [contest({ id: "cached" })],
  };
  const partial = syncResult({ hasAnySuccess: true, hasFailure: true });

  const view = applyCacheFallback(partial, cached);
  assert.equal(view.fromCache, false);
  assert.equal(view.cachedSyncedAt, null);
  assert.equal(view.contests[0].id, "1234");
});

test("全部平台仅信息态（未配置/不支持）不回退缓存", () => {
  const cached = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    contests: [contest({ id: "cached" })],
  };
  const informational = syncResult({
    hasAnySuccess: false,
    hasFailure: false,
    contests: [],
  });

  const view = applyCacheFallback(informational, cached);
  assert.equal(view.fromCache, false);
  assert.deepEqual(view.contests, []);
});

test("全量失败且无缓存时保持失败结果", () => {
  const failed = syncResult({
    hasAnySuccess: false,
    hasFailure: true,
    contests: [],
  });
  const view = applyCacheFallback(failed, null);
  assert.equal(view.fromCache, false);
  assert.deepEqual(view.contests, []);
  assert.equal(view.hasFailure, true);
});
