import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ok, err } = require("../.test-dist/domain/index.js");
const {
  latestSubmittedAt,
  mergeSubmissions,
  syncSubmissions,
} = require("../.test-dist/features/submissions/submissionSync.js");
const {
  buildDailyHeatmap,
  buildDailyProblemMap,
  buildDifficultyBuckets,
  buildDifficultySolveStats,
  buildProblemLog,
  buildProblemVerdictBreakdown,
  buildTagStats,
  buildVerdictBreakdown,
  countAccepted,
} = require("../.test-dist/features/submissions/submissionStats.js");

function submission(platform, id, overrides = {}) {
  return {
    id,
    identity: { platform, handle: `${platform}-user` },
    problemId: overrides.problemId ?? `${platform}-p1`,
    problemName: "Problem",
    problemUrl: `https://example.com/${platform}/${id}`,
    contestId: null,
    submittedAt: "2026-07-28T12:00:00.000Z",
    verdict: "accepted",
    rawVerdict: "OK",
    language: "C++",
    score: null,
    difficulty: null,
    tags: [],
    ...overrides,
  };
}

class FakeAdapter {
  constructor(id, behavior) {
    this.descriptor = {
      id,
      displayName: id,
      identityLabel: "Handle",
      capabilities: new Set(["submissions"]),
    };
    this.calls = [];
    this.getSubmissions = async (handle, query, context) => {
      this.calls.push({ handle, query, context });
      return behavior(handle, query, context);
    };
  }

  supports() {
    return true;
  }
}

function baseError(platform, code) {
  return {
    code,
    platform,
    operation: "getSubmissions",
    message: `${platform} ${code}`,
    retryable: code === "network" || code === "timeout",
    status: null,
    retryAfterSeconds: null,
    cause: null,
  };
}

const HANDLES = { codeforces: "cf", atcoder: "ac", nowcoder: "nc" };

test("三平台成功结果合并并按提交时间降序", async () => {
  const adapters = [
    new FakeAdapter("codeforces", async () =>
      ok([
        submission("codeforces", "1", {
          submittedAt: "2026-07-28T10:00:00.000Z",
        }),
      ]),
    ),
    new FakeAdapter("atcoder", async () =>
      ok([
        submission("atcoder", "2", { submittedAt: "2026-07-28T12:00:00.000Z" }),
      ]),
    ),
    new FakeAdapter("nowcoder", async () =>
      ok([
        submission("nowcoder", "3", {
          submittedAt: "2026-07-28T11:00:00.000Z",
        }),
      ]),
    ),
  ];

  const result = await syncSubmissions(adapters, HANDLES);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, false);
  assert.deepEqual(
    result.submissions.map((s) => s.id),
    ["2", "3", "1"],
    "merged submissions are sorted newest first",
  );
});

test("单平台失败被隔离且不影响其他平台", async () => {
  const adapters = [
    new FakeAdapter("codeforces", async () =>
      ok([submission("codeforces", "1")]),
    ),
    new FakeAdapter("atcoder", async () =>
      err(baseError("atcoder", "network")),
    ),
  ];

  const result = await syncSubmissions(adapters, HANDLES);

  assert.equal(result.hasAnySuccess, true);
  assert.equal(result.hasFailure, true);
  const failed = result.platforms.find((p) => p.platform === "atcoder");
  assert.equal(failed.status, "failed");
  assert.equal(failed.error.code, "network");
  assert.deepEqual(
    result.submissions.map((s) => s.identity.platform),
    ["codeforces"],
  );
});

test("平台意外抛错被隔离为 unknown 错误", async () => {
  const adapters = [
    new FakeAdapter("codeforces", async () => {
      throw new Error("codeforces exploded");
    }),
    new FakeAdapter("atcoder", async () => ok([submission("atcoder", "2")])),
  ];

  const result = await syncSubmissions(adapters, HANDLES);

  const failed = result.platforms.find((p) => p.platform === "codeforces");
  assert.equal(failed.status, "failed");
  assert.equal(failed.error.code, "unknown");
  assert.equal(result.hasAnySuccess, true);
});

test("空 handle 直接 not_configured 且不调用 adapter", async () => {
  const adapter = new FakeAdapter("codeforces", async () =>
    ok([submission("codeforces", "1")]),
  );

  const result = await syncSubmissions([adapter], { codeforces: "   " });

  assert.equal(adapter.calls.length, 0, "adapter must not be called");
  const entry = result.platforms[0];
  assert.equal(entry.status, "not_configured");
  assert.equal(entry.error.code, "not_configured");
  assert.equal(result.hasAnySuccess, false);
  assert.equal(result.hasFailure, false, "not_configured is informational");
});

test("since 与 limit 正确透传给对应平台", async () => {
  const cf = new FakeAdapter("codeforces", async () => ok([]));
  const ac = new FakeAdapter("atcoder", async () => ok([]));

  await syncSubmissions([cf, ac], HANDLES, {
    since: { codeforces: "2026-07-01T00:00:00.000Z" },
    limit: 100,
  });

  assert.deepEqual(cf.calls[0].query, {
    since: "2026-07-01T00:00:00.000Z",
    limit: 100,
  });
  assert.deepEqual(ac.calls[0].query, { limit: 100 });
  assert.equal(cf.calls[0].handle, "cf");
});

test("mergeSubmissions 去重且 incoming 覆盖旧记录", () => {
  const existing = [
    submission("codeforces", "1", {
      verdict: "pending",
      submittedAt: "2026-07-28T10:00:00.000Z",
    }),
    submission("codeforces", "0", {
      submittedAt: "2026-07-27T09:00:00.000Z",
    }),
  ];
  const incoming = [
    submission("codeforces", "1", {
      verdict: "accepted",
      submittedAt: "2026-07-28T10:00:00.000Z",
    }),
    submission("atcoder", "1", { submittedAt: "2026-07-28T11:00:00.000Z" }),
  ];

  const merged = mergeSubmissions(existing, incoming);

  assert.equal(merged.length, 3, "same platform:id merged into one record");
  const updated = merged.find(
    (s) => s.identity.platform === "codeforces" && s.id === "1",
  );
  assert.equal(updated.verdict, "accepted", "incoming record wins");
  assert.deepEqual(
    merged.map((s) => `${s.identity.platform}:${s.id}`),
    ["atcoder:1", "codeforces:1", "codeforces:0"],
    "sorted newest first with stable tiebreaker",
  );
});

test("latestSubmittedAt 返回平台最新时间，无记录返回 null", () => {
  const submissions = [
    submission("codeforces", "1", { submittedAt: "2026-07-27T09:00:00.000Z" }),
    submission("codeforces", "2", { submittedAt: "2026-07-28T10:00:00.000Z" }),
    submission("atcoder", "3", { submittedAt: "2026-07-29T11:00:00.000Z" }),
  ];

  assert.equal(
    latestSubmittedAt(submissions, "codeforces"),
    "2026-07-28T10:00:00.000Z",
  );
  assert.equal(latestSubmittedAt(submissions, "nowcoder"), null);
});

test("countAccepted 按题目去重且忽略非 AC", () => {
  const submissions = [
    submission("codeforces", "1", { problemId: "1000A" }),
    submission("codeforces", "2", { problemId: "1000A" }),
    submission("codeforces", "3", {
      problemId: "1000B",
      verdict: "wrong_answer",
    }),
    submission("atcoder", "4", { problemId: "1000A" }),
  ];

  assert.equal(
    countAccepted(submissions),
    2,
    "same problem twice counts once; cross-platform same id is distinct",
  );
});

test("buildDailyHeatmap 补零并按日计数", () => {
  const now = new Date("2026-07-28T20:00:00.000Z");
  const submissions = [
    submission("codeforces", "1", { submittedAt: "2026-07-28T01:00:00.000Z" }),
    submission("codeforces", "2", {
      submittedAt: "2026-07-28T02:00:00.000Z",
      verdict: "wrong_answer",
    }),
    submission("codeforces", "3", { submittedAt: "2026-07-26T23:59:59.000Z" }),
    submission("codeforces", "4", { submittedAt: "2026-06-01T00:00:00.000Z" }),
    submission("codeforces", "5", { submittedAt: "not-a-date" }),
  ];

  const heatmap = buildDailyHeatmap(submissions, 3, now);

  assert.deepEqual(heatmap, [
    { date: "2026-07-26", total: 1, accepted: 1 },
    { date: "2026-07-27", total: 0, accepted: 0 },
    { date: "2026-07-28", total: 2, accepted: 1 },
  ]);
});

test("buildDailyProblemMap 按上海日期分组且同日同题去重", () => {
  const submissions = [
    submission("codeforces", "1", {
      problemId: "A",
      submittedAt: "2026-07-28T01:00:00.000Z",
    }),
    submission("codeforces", "2", {
      problemId: "A",
      submittedAt: "2026-07-28T02:00:00.000Z",
    }),
    submission("codeforces", "3", {
      problemId: "B",
      verdict: "wrong_answer",
      submittedAt: "2026-07-28T03:00:00.000Z",
    }),
    submission("codeforces", "4", {
      problemId: "C",
      problemName: null,
      submittedAt: "2026-07-30T17:00:00.000Z",
    }),
    submission("codeforces", "5", {
      problemId: "D",
      submittedAt: "not-a-date",
    }),
  ];

  const map = buildDailyProblemMap(submissions);

  assert.deepEqual(Object.keys(map).sort(), ["2026-07-28", "2026-07-31"]);
  assert.deepEqual(
    map["2026-07-28"],
    [
      {
        id: "codeforces:A",
        platform: "codeforces",
        name: "Problem",
        url: "https://example.com/codeforces/1",
        score: null,
      },
    ],
    "同日同题只保留首次出现",
  );
  assert.deepEqual(
    map["2026-07-31"],
    [
      {
        id: "codeforces:C",
        platform: "codeforces",
        name: "C",
        url: "https://example.com/codeforces/4",
        score: null,
      },
    ],
    "UTC 17:00 归入上海次日；name 回退到 problemId",
  );
});

test("buildProblemVerdictBreakdown 每题只计最新一次提交的判定", () => {
  const submissions = [
    submission("codeforces", "1", {
      problemId: "A",
      verdict: "wrong_answer",
      submittedAt: "2026-07-28T10:00:00.000Z",
    }),
    submission("codeforces", "2", {
      problemId: "A",
      verdict: "accepted",
      submittedAt: "2026-07-28T11:00:00.000Z",
    }),
    submission("codeforces", "4", {
      problemId: "B",
      verdict: "wrong_answer",
      submittedAt: "2026-07-28T12:00:00.000Z",
    }),
    submission("codeforces", "3", {
      problemId: "B",
      verdict: "accepted",
      submittedAt: "2026-07-28T09:00:00.000Z",
    }),
  ];

  assert.deepEqual(
    buildProblemVerdictBreakdown(submissions),
    {
      accepted: 1,
      wrong_answer: 1,
      time_limit: 0,
      memory_limit: 0,
      runtime_error: 0,
      compile_error: 0,
      pending: 0,
      other: 0,
    },
    "乱序输入仍按时间戳取最新判定；所有键均存在",
  );
});

test("buildVerdictBreakdown 覆盖全部 verdict 键", () => {
  const submissions = [
    submission("codeforces", "1"),
    submission("codeforces", "2", { verdict: "wrong_answer" }),
    submission("codeforces", "3", { verdict: "wrong_answer" }),
  ];

  const breakdown = buildVerdictBreakdown(submissions);

  assert.equal(breakdown.accepted, 1);
  assert.equal(breakdown.wrong_answer, 2);
  assert.equal(breakdown.time_limit, 0);
  assert.equal(breakdown.memory_limit, 0);
  assert.equal(breakdown.runtime_error, 0);
  assert.equal(breakdown.compile_error, 0);
  assert.equal(breakdown.pending, 0);
  assert.equal(breakdown.other, 0);
});

test("buildTagStats 仅统计 AC 且同题去重", () => {
  const submissions = [
    submission("codeforces", "1", { problemId: "A", tags: ["dp", "math"] }),
    submission("codeforces", "2", { problemId: "A", tags: ["dp", "math"] }),
    submission("codeforces", "3", { problemId: "B", tags: ["dp"] }),
    submission("codeforces", "4", {
      problemId: "C",
      verdict: "wrong_answer",
      tags: ["greedy"],
    }),
  ];

  assert.deepEqual(buildTagStats(submissions), [
    { tag: "dp", count: 2 },
    { tag: "math", count: 1 },
  ]);
  assert.deepEqual(buildTagStats(submissions, 1), [{ tag: "dp", count: 2 }]);
});

test("buildDifficultyBuckets 仅 AC 去重且跳过 null 难度", () => {
  const submissions = [
    submission("codeforces", "1", { problemId: "A", difficulty: 800 }),
    submission("codeforces", "2", { problemId: "A", difficulty: 800 }),
    submission("codeforces", "3", { problemId: "B", difficulty: 1250 }),
    submission("codeforces", "4", { problemId: "C", difficulty: null }),
    submission("codeforces", "5", {
      problemId: "D",
      difficulty: 3500,
      verdict: "wrong_answer",
    }),
  ];

  assert.deepEqual(buildDifficultyBuckets(submissions), [
    { from: 800, to: 1200, count: 1 },
    { from: 1200, to: 1600, count: 1 },
  ]);
});

test("buildDifficultySolveStats 区分 solved/attempted 且补齐空桶", () => {
  const submissions = [
    submission("codeforces", "1", { problemId: "A", difficulty: 850 }),
    submission("codeforces", "2", {
      problemId: "A",
      difficulty: 850,
      verdict: "wrong_answer",
    }),
    submission("codeforces", "3", { problemId: "A", difficulty: 850 }),
    submission("codeforces", "4", {
      problemId: "B",
      difficulty: 1150,
      verdict: "wrong_answer",
    }),
    submission("codeforces", "5", { problemId: "C", difficulty: null }),
    submission("codeforces", "6", { problemId: "D", difficulty: 0 }),
  ];

  assert.deepEqual(
    buildDifficultySolveStats(submissions),
    [
      { bucket: 800, solved: 1, attempted: 0 },
      { bucket: 900, solved: 0, attempted: 0 },
      { bucket: 1000, solved: 0, attempted: 0 },
      { bucket: 1100, solved: 0, attempted: 1 },
    ],
    "同题多次提交只计一次；曾 AC 计 solved，仅 WA 计 attempted；null/<=0 难度跳过；空桶补零",
  );
  assert.deepEqual(buildDifficultySolveStats([]), []);
});

test("buildProblemLog AC 优先于更晚的 WA，两次 AC 取较晚者", () => {
  const submissions = [
    submission("codeforces", "1", {
      problemId: "A",
      submittedAt: "2026-07-28T10:00:00.000Z",
    }),
    submission("codeforces", "2", {
      problemId: "A",
      verdict: "wrong_answer",
      difficulty: 1400,
      submittedAt: "2026-07-28T12:00:00.000Z",
    }),
    submission("codeforces", "3", {
      problemId: "B",
      submittedAt: "2026-07-28T09:00:00.000Z",
    }),
    submission("codeforces", "4", {
      problemId: "B",
      submittedAt: "2026-07-28T11:00:00.000Z",
    }),
  ];

  const [day] = buildProblemLog(submissions);

  const a = day.problems.find((p) => p.problemId === "A");
  assert.equal(a.verdict, "accepted", "更晚的 WA 不覆盖 AC");
  assert.equal(a.submittedAt, "2026-07-28T10:00:00.000Z");
  assert.equal(
    a.difficulty,
    1400,
    "难度回退到全部提交中首个非空值（含未被选中的提交）",
  );
  const b = day.problems.find((p) => p.problemId === "B");
  assert.equal(b.submittedAt, "2026-07-28T11:00:00.000Z", "两次 AC 取较晚者");
  assert.equal(b.difficulty, null, "全部提交难度为空则为 null");
});

test("buildProblemLog 按上海日期降序分组，日内按时间降序", () => {
  const submissions = [
    submission("codeforces", "1", {
      problemId: "A",
      submittedAt: "2026-07-27T10:00:00.000Z",
    }),
    submission("codeforces", "2", {
      problemId: "B",
      difficulty: 800,
      submittedAt: "2026-07-28T17:00:00.000Z",
    }),
    submission("codeforces", "3", {
      problemId: "C",
      submittedAt: "2026-07-27T12:00:00.000Z",
    }),
    submission("codeforces", "4", {
      problemId: "D",
      submittedAt: "not-a-date",
    }),
  ];

  const log = buildProblemLog(submissions);

  assert.deepEqual(
    log.map((d) => d.date),
    ["2026-07-29", "2026-07-27"],
    "UTC 17:00 归入上海次日；无效日期的题整体丢弃",
  );
  assert.deepEqual(
    log[1].problems.map((p) => p.problemId),
    ["C", "A"],
    "日内按提交时间降序",
  );
  assert.deepEqual(log[0].problems, [
    {
      key: "codeforces:B",
      platform: "codeforces",
      problemId: "B",
      name: "Problem",
      url: "https://example.com/codeforces/2",
      score: null,
      difficulty: 800,
      verdict: "accepted",
      submittedAt: "2026-07-28T17:00:00.000Z",
    },
  ]);
});
