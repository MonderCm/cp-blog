import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  latestSubmittedAt,
  mergeSubmissions,
} = require("../.test-dist/features/submissions/submissionSync.js");
const {
  buildDailyHeatmap,
  buildDifficultyBuckets,
  buildTagStats,
  buildVerdictBreakdown,
  countAccepted,
} = require("../.test-dist/features/submissions/submissionStats.js");
const {
  normalizeSubmissionCache,
} = require("../.test-dist/features/submissions/submissionCache.js");
const {
  groupContestsByDate,
} = require("../.test-dist/features/contests/contestSync.js");

// 性能冒烟阈值故意宽松（慢机器 / CI 容忍），目的是拦截 O(n^2) 级别的
// 回归，而不是做微基准。UI 渲染侧本身有界：最近提交列表上限 20 行、
// 热力图固定 84 格、比赛列表受同步窗口约束，无需虚拟化。
const PLATFORMS = ["codeforces", "atcoder", "nowcoder"];
const VERDICTS = ["accepted", "wrong_answer", "time_limit", "other"];
const TAGS = ["dp", "math", "greedy", "graphs", "strings", "trees"];

function buildSubmissions(count, seedOffset = 0) {
  const submissions = [];
  for (let i = 0; i < count; i += 1) {
    const n = i + seedOffset;
    const platform = PLATFORMS[n % PLATFORMS.length];
    submissions.push({
      id: String(1_000_000 + n),
      identity: { platform, handle: `${platform}-user` },
      problemId: `p${n % 2000}`,
      problemName: `Problem ${n % 2000}`,
      problemUrl: `https://example.com/${platform}/p${n % 2000}`,
      contestId: null,
      submittedAt: new Date(
        Date.UTC(2026, 0, 1) + (n % 365) * 86_400_000 + (n % 86_400) * 1000,
      ).toISOString(),
      verdict: VERDICTS[n % VERDICTS.length],
      rawVerdict: "raw",
      language: "C++",
      score: null,
      difficulty: 800 + (n % 8) * 400,
      tags: [TAGS[n % TAGS.length], TAGS[(n + 1) % TAGS.length]],
    });
  }
  return submissions;
}

function timed(label, budgetMs, run) {
  const start = performance.now();
  const value = run();
  const elapsed = performance.now() - start;
  assert.ok(
    elapsed < budgetMs,
    `${label} took ${elapsed.toFixed(0)}ms, budget ${budgetMs}ms`,
  );
  return value;
}

test("mergeSubmissions 在 2 万条重叠数据下线性完成且无重复", () => {
  const existing = buildSubmissions(10_000);
  const incoming = buildSubmissions(10_000, 5_000); // 一半键重叠

  const merged = timed("mergeSubmissions(10k+10k)", 3_000, () =>
    mergeSubmissions(existing, incoming),
  );

  assert.equal(merged.length, 15_000, "overlapping keys are deduplicated");
  const keys = new Set(merged.map((s) => `${s.identity.platform}:${s.id}`));
  assert.equal(keys.size, merged.length, "no duplicate platform:id keys");
  for (let i = 1; i < merged.length; i += 1) {
    assert.ok(
      merged[i - 1].submittedAt >= merged[i].submittedAt,
      "merged list stays sorted newest first",
    );
  }
});

test("统计函数在 2 万条提交下完成于预算内", () => {
  const submissions = buildSubmissions(20_000);

  const solved = timed("countAccepted(20k)", 1_000, () =>
    countAccepted(submissions),
  );
  assert.ok(solved > 0);

  const heatmap = timed("buildDailyHeatmap(20k, 365d)", 1_500, () =>
    buildDailyHeatmap(submissions, 365, new Date("2026-12-31T00:00:00.000Z")),
  );
  assert.equal(heatmap.length, 365);

  const breakdown = timed("buildVerdictBreakdown(20k)", 1_000, () =>
    buildVerdictBreakdown(submissions),
  );
  assert.equal(
    Object.values(breakdown).reduce((a, b) => a + b, 0),
    20_000,
  );

  const tags = timed("buildTagStats(20k)", 1_000, () =>
    buildTagStats(submissions, 10),
  );
  assert.ok(tags.length > 0 && tags.length <= 10);

  const buckets = timed("buildDifficultyBuckets(20k)", 1_000, () =>
    buildDifficultyBuckets(submissions),
  );
  assert.ok(buckets.length > 0);

  timed("latestSubmittedAt(20k)", 500, () =>
    latestSubmittedAt(submissions, "codeforces"),
  );
});

test("缓存归一化在 2 万条记录（含损坏）下完成于预算内", () => {
  const submissions = buildSubmissions(20_000);
  const payload = {
    version: 1,
    submissions: [...submissions, "garbage", { id: "" }, null],
    cursors: { codeforces: "2026-07-28T12:00:00.000Z" },
    updatedAt: "2026-07-28T12:00:00.000Z",
  };
  const raw = JSON.stringify(payload);

  const cache = timed("parse+normalize(20k)", 3_000, () =>
    normalizeSubmissionCache(JSON.parse(raw)),
  );

  assert.equal(cache.submissions.length, 20_000, "corrupted entries dropped");
});

test("比赛按日分组在 5 千场比赛下完成于预算内", () => {
  const contests = [];
  for (let i = 0; i < 5_000; i += 1) {
    contests.push({
      id: String(i),
      platform: PLATFORMS[i % PLATFORMS.length],
      name: `Contest ${i}`,
      startsAt: new Date(
        Date.UTC(2026, 6, 1) + (i % 30) * 86_400_000 + i * 1000,
      ).toISOString(),
      durationSeconds: 7200,
      url: `https://example.com/contest/${i}`,
    });
  }

  const groups = timed("groupContestsByDate(5k)", 1_000, () =>
    groupContestsByDate(contests),
  );

  assert.equal(groups.length, 30);
  assert.equal(
    groups.reduce((sum, group) => sum + group.contests.length, 0),
    5_000,
  );
});
