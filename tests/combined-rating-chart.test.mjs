import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  buildContestUrl,
  computeMonthTicks,
  computeYDomainMax,
  formatTimeTick,
  getCfBandColor,
  mergeRatingSeries,
} = require("../.test-dist/features/ratings/combinedRatingChart.js");

function summary(platform, history) {
  return {
    identity: { platform, handle: platform },
    current: null,
    maximum: null,
    rankLabel: null,
    maxRankLabel: null,
    history,
  };
}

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

test("mergeRatingSeries 时间并集 + 前向填充 + 首场之前为 null", () => {
  const points = mergeRatingSeries([
    summary("codeforces", [
      point("2026-01-01T12:00:00.000Z", 1400, {
        contestId: "2000",
        contestName: "CF Round",
        rank: 321,
      }),
      point("2026-03-01T12:00:00.000Z", 1500),
    ]),
    summary("atcoder", [point("2026-02-01T12:00:00.000Z", 800)]),
  ]);

  assert.equal(points.length, 3);
  assert.deepEqual(
    points.map((p) => [p.codeforces, p.atcoder, p.nowcoder]),
    [
      [1400, null, null],
      [1400, 800, null],
      [1500, 800, null],
    ],
  );
  assert.deepEqual(Object.keys(points[0].events), ["codeforces"]);
  assert.deepEqual(Object.keys(points[1].events), ["atcoder"]);
  assert.equal(points[0].events.codeforces.contestName, "CF Round");
  assert.equal(points[0].events.codeforces.rank, 321);
  assert.equal(
    points[0].events.codeforces.contestUrl,
    "https://codeforces.com/contest/2000",
  );
});

test("delta 相对同平台上一场,首场为 null;同时间点可有多平台事件", () => {
  const sameTime = "2026-01-10T12:00:00.000Z";
  const points = mergeRatingSeries([
    summary("codeforces", [
      point("2026-01-01T12:00:00.000Z", 1400),
      point(sameTime, 1360),
    ]),
    summary("nowcoder", [point(sameTime, 1600)]),
  ]);

  assert.equal(points.length, 2);
  assert.equal(points[0].events.codeforces.delta, null);
  assert.equal(points[1].events.codeforces.delta, -40);
  assert.equal(points[1].events.nowcoder.delta, null);
  assert.deepEqual(Object.keys(points[1].events).sort(), [
    "codeforces",
    "nowcoder",
  ]);
});

test("非法日期被丢弃,空输入返回空序列", () => {
  assert.deepEqual(mergeRatingSeries([]), []);
  assert.deepEqual(
    mergeRatingSeries([summary("codeforces", [point("bad-date", 1400)])]),
    [],
  );
});

test("buildContestUrl 覆盖三平台与空 ID", () => {
  assert.equal(
    buildContestUrl("codeforces", "2042"),
    "https://codeforces.com/contest/2042",
  );
  assert.equal(
    buildContestUrl("atcoder", "abc405"),
    "https://atcoder.jp/contests/abc405",
  );
  assert.equal(buildContestUrl("nowcoder", "123"), null);
  assert.equal(buildContestUrl("codeforces", null), null);
  assert.equal(buildContestUrl("codeforces", ""), null);
});

test("computeMonthTicks 短跨度按双月、长跨度按年,空输入安全", () => {
  const short = computeMonthTicks([
    Date.UTC(2026, 1, 15),
    Date.UTC(2026, 6, 1),
  ]);
  assert.equal(short.yearly, false);
  assert.deepEqual(short.ticks, [
    Date.UTC(2026, 2, 1),
    Date.UTC(2026, 4, 1),
    Date.UTC(2026, 6, 1),
  ]);

  const long = computeMonthTicks([Date.UTC(2022, 3, 1), Date.UTC(2026, 5, 1)]);
  assert.equal(long.yearly, true);
  assert.deepEqual(
    long.ticks,
    [2022, 2023, 2024, 2025, 2026].map((y) => Date.UTC(y, 0, 1)),
  );

  assert.deepEqual(computeMonthTicks([]), { ticks: [], yearly: false });
});

test("formatTimeTick 输出 CF 官网同款文案", () => {
  assert.equal(formatTimeTick(Date.UTC(2026, 2, 1), false), "Mar 2026");
  assert.equal(formatTimeTick(Date.UTC(2024, 0, 1), true), "2024");
});

test("computeYDomainMax 取峰值段位的上一档并封顶 4000", () => {
  const at = (rating) =>
    mergeRatingSeries([
      summary("codeforces", [point("2026-01-01T00:00:00.000Z", rating)]),
    ]);
  assert.equal(computeYDomainMax(at(900)), 1400);
  assert.equal(computeYDomainMax(at(1950)), 2300);
  assert.equal(computeYDomainMax(at(3200)), 4000);
  assert.equal(computeYDomainMax([]), 1400);
});

test("getCfBandColor 与段位边界一致", () => {
  assert.equal(getCfBandColor(0), "#cccccc");
  assert.equal(getCfBandColor(1199), "#cccccc");
  assert.equal(getCfBandColor(1200), "#77ff77");
  assert.equal(getCfBandColor(2400), "#ff7777");
  assert.equal(getCfBandColor(4500), "#aa0000");
});
