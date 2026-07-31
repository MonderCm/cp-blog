import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  buildRatingDomain,
  buildRatingSeries,
  hasDrawableHistory,
} = require("../.test-dist/features/ratings/ratingChart.js");

function point(occurredAt, rating, overrides = {}) {
  return {
    occurredAt,
    rating,
    contestId: null,
    contestName: null,
    rank: null,
    ...overrides,
  };
}

test("buildRatingSeries 按时间升序并保留比赛信息", () => {
  const series = buildRatingSeries([
    point("2026-03-01T12:00:00.000Z", 1500, {
      contestName: "Round B",
      rank: 120,
    }),
    point("2026-01-01T12:00:00.000Z", 1400, { contestName: "Round A" }),
    point("2026-06-01T12:00:00.000Z", 1550),
  ]);

  assert.deepEqual(
    series.map((p) => p.rating),
    [1400, 1500, 1550],
  );
  assert.equal(series[1].contestName, "Round B");
  assert.equal(series[1].rank, 120);
  assert.equal(series[0].time, Date.parse("2026-01-01T12:00:00.000Z"));
});

test("非法日期与非有限 rating 被丢弃，重复时间取后者", () => {
  const series = buildRatingSeries([
    point("not-a-date", 1500),
    point("2026-01-01T12:00:00.000Z", Number.NaN),
    point("2026-01-01T12:00:00.000Z", Infinity),
    point("2026-02-01T12:00:00.000Z", 1300),
    point("2026-02-01T12:00:00.000Z", 1350),
  ]);

  assert.equal(series.length, 1);
  assert.equal(series[0].rating, 1350);
});

test("buildRatingDomain 外扩到步长边界且不为负", () => {
  const series = buildRatingSeries([
    point("2026-01-01T00:00:00.000Z", 1432),
    point("2026-02-01T00:00:00.000Z", 1518),
  ]);
  const domain = buildRatingDomain(series);
  assert.equal(domain.min, 1300);
  assert.equal(domain.max, 1600);

  const nearZero = buildRatingDomain(
    buildRatingSeries([point("2026-01-01T00:00:00.000Z", 20)]),
  );
  assert.equal(nearZero.min, 0);
  assert.equal(nearZero.max >= 70, true);

  assert.deepEqual(buildRatingDomain([]), { min: 0, max: 100 });
});

test("hasDrawableHistory 区分空历史与可绘制历史", () => {
  const summary = (history) => ({
    identity: { platform: "codeforces", handle: "cf" },
    current: 1500,
    maximum: 1600,
    rankLabel: null,
    maxRankLabel: null,
    history,
  });

  assert.equal(hasDrawableHistory(summary([])), false);
  assert.equal(hasDrawableHistory(summary([point("bad", 1)])), false);
  assert.equal(
    hasDrawableHistory(summary([point("2026-01-01T00:00:00.000Z", 1400)])),
    true,
  );
});
