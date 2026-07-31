import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  SUBMISSION_CACHE_KEY,
  loadSubmissionCache,
  normalizeSubmissionCache,
  saveSubmissionCache,
} = require("../.test-dist/features/submissions/submissionCache.js");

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

function submission(platform, id, overrides = {}) {
  return {
    id,
    identity: { platform, handle: `${platform}-user` },
    problemId: "1000A",
    problemName: "Problem",
    problemUrl: "https://example.com/p/1000A",
    contestId: null,
    submittedAt: "2026-07-28T12:00:00.000Z",
    verdict: "accepted",
    rawVerdict: "OK",
    language: "C++",
    score: null,
    difficulty: null,
    tags: ["dp"],
    ...overrides,
  };
}

test("保存后可完整读回提交与增量游标", () => {
  const storage = createFakeStorage();
  const cache = {
    submissions: [submission("codeforces", "1")],
    cursors: { codeforces: "2026-07-28T12:00:00.000Z" },
    updatedAt: "2026-07-28T12:30:00.000Z",
  };

  saveSubmissionCache(storage, cache);
  const loaded = loadSubmissionCache(storage);

  assert.deepEqual(loaded, cache);
});

test("空存储与损坏 JSON 均按缓存缺失处理", () => {
  assert.equal(loadSubmissionCache(createFakeStorage()), null);
  assert.equal(
    loadSubmissionCache(
      createFakeStorage({ [SUBMISSION_CACHE_KEY]: "{corrupted" }),
    ),
    null,
  );
});

test("未知版本与非法顶层结构被整体拒绝", () => {
  assert.equal(normalizeSubmissionCache(null), null);
  assert.equal(normalizeSubmissionCache({ version: 2, submissions: [] }), null);
  assert.equal(
    normalizeSubmissionCache({
      version: 1,
      submissions: "not-an-array",
      updatedAt: "2026-07-28T12:00:00.000Z",
    }),
    null,
  );
});

test("损坏的单条记录被丢弃而不是失败整个缓存", () => {
  const cache = normalizeSubmissionCache({
    version: 1,
    submissions: [
      submission("codeforces", "1"),
      { id: "", identity: { platform: "codeforces", handle: "x" } },
      submission("codeforces", "2", { verdict: "not-a-verdict" }),
      submission("codeforces", "3", { submittedAt: "not-a-date" }),
      submission("atcoder", "4"),
      "garbage",
    ],
    cursors: {},
    updatedAt: "2026-07-28T12:00:00.000Z",
  });

  assert.deepEqual(
    cache.submissions.map((s) => `${s.identity.platform}:${s.id}`),
    ["codeforces:1", "atcoder:4"],
  );
});

test("非法游标被丢弃，合法游标保留", () => {
  const cache = normalizeSubmissionCache({
    version: 1,
    submissions: [],
    cursors: {
      codeforces: "2026-07-28T12:00:00.000Z",
      atcoder: "not-a-date",
      unknown_platform: "2026-07-28T12:00:00.000Z",
      nowcoder: 42,
    },
    updatedAt: "2026-07-28T12:00:00.000Z",
  });

  assert.deepEqual(cache.cursors, {
    codeforces: "2026-07-28T12:00:00.000Z",
  });
});

test("存储写入失败被静默忽略", () => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error("quota exceeded");
    },
  };

  assert.doesNotThrow(() =>
    saveSubmissionCache(storage, {
      submissions: [],
      cursors: {},
      updatedAt: "2026-07-28T12:00:00.000Z",
    }),
  );
});
