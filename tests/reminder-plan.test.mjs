import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  buildReminderPlan,
  formatReminderMessage,
  nextReminderDelayMs,
} = require("../.test-dist/features/reminders/reminderPlan.js");

const NOW = "2026-07-29T00:00:00.000Z";

function contest(platform, id, startsAt, overrides = {}) {
  return {
    id,
    platform,
    name: `${platform} contest ${id}`,
    startsAt,
    durationSeconds: 7200,
    url: `https://example.com/${platform}/${id}`,
    ...overrides,
  };
}

test("按提醒时刻升序生成计划并预留提前量", () => {
  const plan = buildReminderPlan(
    [
      contest("codeforces", "1", "2026-07-29T12:00:00.000Z"),
      contest("atcoder", "2", "2026-07-29T10:00:00.000Z"),
    ],
    { leadMinutes: 30, now: NOW },
  );

  assert.deepEqual(
    plan.map((entry) => entry.key),
    ["atcoder:2", "codeforces:1"],
  );
  assert.equal(plan[0].remindAt, "2026-07-29T09:30:00.000Z");
  assert.equal(plan[1].remindAt, "2026-07-29T11:30:00.000Z");
});

test("提醒时刻已过或开始时间非法的比赛被丢弃", () => {
  const plan = buildReminderPlan(
    [
      contest("codeforces", "past", "2026-07-29T00:10:00.000Z"),
      contest("codeforces", "bad", "not-a-date"),
      contest("codeforces", "ok", "2026-07-29T01:00:00.000Z"),
    ],
    { leadMinutes: 30, now: NOW },
  );

  assert.deepEqual(
    plan.map((entry) => entry.contestId),
    ["ok"],
  );
});

test("favoriteKeys 提供时仅提醒收藏的比赛", () => {
  const contests = [
    contest("codeforces", "1", "2026-07-29T12:00:00.000Z"),
    contest("atcoder", "2", "2026-07-29T13:00:00.000Z"),
  ];

  const plan = buildReminderPlan(contests, {
    leadMinutes: 15,
    now: NOW,
    favoriteKeys: new Set(["atcoder:2"]),
  });

  assert.deepEqual(
    plan.map((entry) => entry.key),
    ["atcoder:2"],
  );
});

test("重复 platform:id 只提醒一次，负提前量按 0 处理", () => {
  const plan = buildReminderPlan(
    [
      contest("codeforces", "1", "2026-07-29T12:00:00.000Z"),
      contest("codeforces", "1", "2026-07-29T12:00:00.000Z"),
    ],
    { leadMinutes: -10, now: NOW },
  );

  assert.equal(plan.length, 1);
  assert.equal(plan[0].remindAt, "2026-07-29T12:00:00.000Z");
});

test("nextReminderDelayMs 返回首个提醒的延迟且不为负", () => {
  const plan = buildReminderPlan(
    [contest("codeforces", "1", "2026-07-29T01:00:00.000Z")],
    { leadMinutes: 30, now: NOW },
  );

  assert.equal(nextReminderDelayMs(plan, NOW), 30 * 60_000);
  assert.equal(
    nextReminderDelayMs(plan, "2026-07-29T00:45:00.000Z"),
    0,
    "a reminder already due fires immediately instead of going negative",
  );
  assert.equal(nextReminderDelayMs([], NOW), null);
});

test("提醒文案包含比赛名并可读", () => {
  const [entry] = buildReminderPlan(
    [contest("codeforces", "1", "2026-07-29T12:00:00.000Z")],
    { leadMinutes: 30, now: NOW },
  );

  const message = formatReminderMessage(entry);
  assert.equal(message.title, "比赛即将开始");
  assert.ok(message.body.includes("codeforces contest 1"));
});
