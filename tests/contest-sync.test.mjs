import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ok, err } = require("../.test-dist/domain/index.js");
const {
  syncContests,
  groupContestsByDate,
  lookaheadRange,
} = require("../.test-dist/features/contests/contestSync.js");

function contest(id, platform, startsAt) {
  return {
    id,
    platform,
    name: `${platform}-${id}`,
    startsAt,
    durationSeconds: 7200,
    url: `https://example.com/${platform}/${id}`,
    rated: null,
  };
}

class FakeAdapter {
  constructor(id, behavior) {
    this.descriptor = {
      id,
      displayName: id,
      identityLabel: "Handle",
      capabilities: new Set(["contests"]),
    };
    this.behavior = behavior;
  }

  supports() {
    return true;
  }

  getContests(query) {
    return this.behavior(query);
  }
}

function successAdapter(id, contests, delayMs = 0) {
  return new FakeAdapter(id, async () => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    return ok(contests);
  });
}

function failureAdapter(id, error) {
  return new FakeAdapter(id, () => err(error));
}

function throwingAdapter(id) {
  return new FakeAdapter(id, async () => {
    throw new Error(`${id} exploded`);
  });
}

function baseError(platform, code) {
  return {
    code,
    platform,
    operation: "getContests",
    message: `${platform} ${code}`,
    retryable: code === "network" || code === "timeout",
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
}

const QUERY = {
  from: "2030-01-01T00:00:00.000Z",
  to: "2030-02-01T00:00:00.000Z",
};

test("合并三个平台结果并按开始时间升序排序", async () => {
  const adapters = [
    successAdapter("codeforces", [
      contest("3", "codeforces", "2030-01-05T12:00:00.000Z"),
    ]),
    successAdapter("atcoder", [
      contest("1", "atcoder", "2030-01-01T09:00:00.000Z"),
    ]),
    successAdapter("nowcoder", [
      contest("2", "nowcoder", "2030-01-03T10:00:00.000Z"),
    ]),
  ];

  const result = await syncContests(adapters, QUERY);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.contests.map((c) => c.id),
    ["1", "2", "3"],
  );
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["success", "success", "success"],
  );
});

test("单个平台失败不影响其他平台", async () => {
  const adapters = [
    successAdapter("codeforces", [
      contest("3", "codeforces", "2030-01-05T12:00:00.000Z"),
    ]),
    failureAdapter("atcoder", baseError("atcoder", "network")),
    successAdapter("nowcoder", [
      contest("2", "nowcoder", "2030-01-03T10:00:00.000Z"),
    ]),
  ];

  const result = await syncContests(adapters, QUERY);

  assert.equal(result.hasFailure, true);
  assert.equal(result.contests.length, 2);
  assert.deepEqual(result.contests.map((c) => c.platform).sort(), [
    "codeforces",
    "nowcoder",
  ]);

  const atcoder = result.platforms.find((p) => p.platform === "atcoder");
  assert.equal(atcoder.status, "failed");
  assert.equal(atcoder.contests.length, 0);
  assert.equal(atcoder.error.code, "network");
  assert.equal(atcoder.error.cause, null);
});

test("平台意外抛错被隔离为 unknown 错误", async () => {
  const adapters = [
    successAdapter("codeforces", [
      contest("3", "codeforces", "2030-01-05T12:00:00.000Z"),
    ]),
    throwingAdapter("atcoder"),
  ];

  const result = await syncContests(adapters, QUERY);

  assert.equal(result.hasFailure, true);
  assert.equal(
    result.platforms.find((p) => p.platform === "atcoder").status,
    "failed",
  );
  assert.equal(
    result.platforms.find((p) => p.platform === "atcoder").error.code,
    "unknown",
  );
});

test("未配置与不支持平台不计入失败", async () => {
  const adapters = [
    successAdapter("codeforces", [
      contest("3", "codeforces", "2030-01-05T12:00:00.000Z"),
    ]),
    failureAdapter("atcoder", baseError("atcoder", "not_configured")),
    failureAdapter("nowcoder", baseError("nowcoder", "unsupported")),
  ];

  const result = await syncContests(adapters, QUERY);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["success", "not_configured", "unsupported"],
  );
});

test("全部空结果时聚合为空且无成功", async () => {
  const adapters = [
    successAdapter("codeforces", []),
    successAdapter("atcoder", []),
  ];

  const result = await syncContests(adapters, QUERY);

  assert.equal(result.hasAnySuccess, true); // platforms reported success
  assert.equal(result.hasFailure, false);
  assert.equal(result.contests.length, 0);
});

test("按 UTC 日期分组并保持日期升序", () => {
  const contests = [
    contest("1", "atcoder", "2030-01-01T09:00:00.000Z"),
    contest("2", "nowcoder", "2030-01-03T10:00:00.000Z"),
    contest("3", "codeforces", "2030-01-01T18:00:00.000Z"),
    contest("4", "atcoder", "2030-01-03T08:00:00.000Z"),
  ];

  const groups = groupContestsByDate(contests);

  assert.deepEqual(
    groups.map((g) => g.date),
    ["2030-01-01", "2030-01-03"],
  );
  assert.equal(groups[0].contests.length, 2);
  assert.equal(groups[1].contests.length, 2);
});

test("跨平台同 id 不会被重复计入", async () => {
  const shared = contest("dup", "codeforces", "2030-01-05T12:00:00.000Z");
  const adapters = [
    successAdapter("codeforces", [shared]),
    successAdapter("atcoder", [shared]),
  ];

  const result = await syncContests(adapters, QUERY);
  assert.equal(result.contests.length, 1);
});

test("lookaheadRange 根据天数推算窗口且回退非法值", () => {
  const now = new Date("2030-01-01T00:00:00.000Z");
  const { from, to } = lookaheadRange(14, now);
  assert.equal(from, "2030-01-01T00:00:00.000Z");
  assert.equal(to, "2030-01-15T00:00:00.000Z");

  const fallback = lookaheadRange(-3, now);
  assert.equal(fallback.to, "2030-01-08T00:00:00.000Z");
});
