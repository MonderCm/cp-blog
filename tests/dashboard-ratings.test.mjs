import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ok, err } = require("../.test-dist/domain/index.js");
const { syncRatings } = require("../.test-dist/features/ratings/ratingSync.js");

function ratingSummary(platform, handle, current, maximum, rank, maxRank) {
  return {
    identity: { platform, handle },
    current,
    maximum,
    rankLabel: rank,
    maxRankLabel: maxRank,
    history: [],
  };
}

class FakeAdapter {
  constructor(id, behavior) {
    this.descriptor = {
      id,
      displayName: id,
      identityLabel: "Handle",
      capabilities: new Set(["rating"]),
    };
    this.getRating = behavior;
  }

  supports() {
    return true;
  }
}

function successAdapter(id, summary) {
  return new FakeAdapter(id, async () => ok(summary));
}

function failureAdapter(id, error) {
  return new FakeAdapter(id, async () => err(error));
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
    operation: "getRating",
    message: `${platform} ${code}`,
    retryable: code === "network" || code === "timeout",
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
}

test("合并三个平台结果并暴露 Rating 字段", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    successAdapter(
      "atcoder",
      ratingSummary("atcoder", "ac", 1200, 1300, "青色", "水色"),
    ),
    successAdapter(
      "nowcoder",
      ratingSummary("nowcoder", "nc", 2000, 2100, "A", "B"),
    ),
  ];
  const handles = { codeforces: "cf", atcoder: "ac", nowcoder: "nc" };

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.platforms.map((p) => p.platform),
    ["codeforces", "atcoder", "nowcoder"],
  );
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["success", "success", "success"],
  );
  const cf = result.platforms.find((p) => p.platform === "codeforces");
  assert.equal(cf.rating.current, 1500);
  assert.equal(cf.rating.maximum, 1600);
  assert.equal(cf.rating.rankLabel, "Expert");
  assert.equal(cf.rating.maxRankLabel, "Candidate Master");
});

test("单个平台失败不影响其他平台", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    failureAdapter("atcoder", baseError("atcoder", "network")),
    successAdapter(
      "nowcoder",
      ratingSummary("nowcoder", "nc", 2000, 2100, "A", "B"),
    ),
  ];
  const handles = { codeforces: "cf", atcoder: "ac", nowcoder: "nc" };

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, true);
  assert.equal(result.platforms.length, 3);

  const atcoder = result.platforms.find((p) => p.platform === "atcoder");
  assert.equal(atcoder.status, "failed");
  assert.equal(atcoder.rating, null);
  assert.equal(atcoder.error.code, "network");
});

test("平台意外抛错被隔离为 unknown 错误", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    throwingAdapter("atcoder"),
  ];
  const handles = { codeforces: "cf", atcoder: "ac" };

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasFailure, true);
  assert.equal(result.hasAnySuccess, true);
  const atcoder = result.platforms.find((p) => p.platform === "atcoder");
  assert.equal(atcoder.status, "failed");
  assert.equal(atcoder.error.code, "unknown");
});

test("空 handle 的平台被跳过为 not_configured", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    successAdapter(
      "atcoder",
      ratingSummary("atcoder", "ac", 1200, 1300, "青色", "水色"),
    ),
    successAdapter(
      "nowcoder",
      ratingSummary("nowcoder", "nc", 2000, 2100, "A", "B"),
    ),
  ];
  const handles = { codeforces: "cf", atcoder: "", nowcoder: "nc" };

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["success", "not_configured", "success"],
  );
  const atcoder = result.platforms.find((p) => p.platform === "atcoder");
  assert.equal(atcoder.error.code, "not_configured");
});

test("adapter 返回 not_configured / unsupported 不计入失败", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    failureAdapter("atcoder", baseError("atcoder", "not_configured")),
    failureAdapter("nowcoder", baseError("nowcoder", "unsupported")),
  ];
  const handles = { codeforces: "cf", atcoder: "ac", nowcoder: "nc" };

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["success", "not_configured", "unsupported"],
  );
});

test("全部 handles 为空时聚合无成功也无失败", async () => {
  const adapters = [
    successAdapter(
      "codeforces",
      ratingSummary(
        "codeforces",
        "cf",
        1500,
        1600,
        "Expert",
        "Candidate Master",
      ),
    ),
    successAdapter(
      "atcoder",
      ratingSummary("atcoder", "ac", 1200, 1300, "青色", "水色"),
    ),
  ];
  const handles = {};

  const result = await syncRatings(adapters, handles);

  assert.equal(result.hasAnySuccess, false);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.platforms.map((p) => p.status),
    ["not_configured", "not_configured"],
  );
});
