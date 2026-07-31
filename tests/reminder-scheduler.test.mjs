import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  createReminderScheduler,
} = require("../.test-dist/features/reminders/reminderScheduler.js");

/** Manual clock + timer queue so scheduler timing is deterministic in tests. */
function createFakeTimers(startMs) {
  let current = startMs;
  let nextId = 1;
  const timers = new Map();
  return {
    now: () => new Date(current),
    setTimeout: (cb, ms) => {
      const id = nextId++;
      timers.set(id, { fireAt: current + ms, cb });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id);
    },
    tick(ms) {
      current += ms;
      let due = [...timers.entries()].filter(([, t]) => t.fireAt <= current);
      while (due.length > 0) {
        for (const [id, t] of due) {
          timers.delete(id);
          t.cb();
        }
        due = [...timers.entries()].filter(([, t]) => t.fireAt <= current);
      }
    },
    pendingCount: () => timers.size,
  };
}

function makeContest(id, platform, startsAt, name = id) {
  return {
    id,
    platform,
    name,
    startsAt,
    durationSeconds: 7200,
    url: `https://example.com/${id}`,
    rated: true,
  };
}

function makeScheduler(timers, sends) {
  return createReminderScheduler({
    now: timers.now,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    send: (message) => sends.push(message),
  });
}

test("提醒关闭时不安排任何定时器", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  scheduler.update({
    contests: [makeContest("cf1", "codeforces", "2026-08-01T01:00:00Z")],
    reminders: { enabled: false, leadMinutes: 15 },
  });
  assert.equal(timers.pendingCount(), 0);
  timers.tick(3 * 60 * 60 * 1000);
  assert.equal(sends.length, 0);
});

test("单个比赛到点弹出一次提醒，文案正确", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  scheduler.update({
    contests: [
      makeContest(
        "cf1",
        "codeforces",
        "2026-08-01T01:00:00Z",
        "Codeforces Round 1",
      ),
    ],
    reminders: { enabled: true, leadMinutes: 15 },
  });
  // remindAt = 01:00 - 15min = 00:45 -> 45min from now
  assert.equal(timers.pendingCount(), 1);
  timers.tick(45 * 60 * 1000);
  assert.equal(sends.length, 1);
  assert.equal(sends[0].title, "比赛即将开始");
  assert.match(sends[0].body, /Codeforces Round 1/);
  assert.match(sends[0].body, /开始/);
  // No further timers once the only contest has fired.
  assert.equal(timers.pendingCount(), 0);
  timers.tick(60 * 60 * 1000);
  assert.equal(sends.length, 1);
});

test("两场比赛按时间先后各弹出一次", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  scheduler.update({
    contests: [
      makeContest("cf1", "codeforces", "2026-08-01T02:00:00Z", "CF"),
      makeContest("ac1", "atcoder", "2026-08-01T01:00:00Z", "ATC"),
    ],
    reminders: { enabled: true, leadMinutes: 15 },
  });
  // ATC reminds first at 00:45, then CF at 01:45
  timers.tick(45 * 60 * 1000);
  assert.equal(sends.length, 1);
  assert.match(sends[0].body, /ATC/);
  timers.tick(60 * 60 * 1000);
  assert.equal(sends.length, 2);
  assert.match(sends[1].body, /CF/);
  timers.tick(2 * 60 * 60 * 1000);
  assert.equal(sends.length, 2);
});

test("刷新比赛列表不会重复提醒已通知的比赛", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  const contests = [
    makeContest("cf1", "codeforces", "2026-08-01T02:00:00Z", "CF"),
    makeContest("ac1", "atcoder", "2026-08-01T01:00:00Z", "ATC"),
  ];
  scheduler.update({ contests, reminders: { enabled: true, leadMinutes: 15 } });
  timers.tick(45 * 60 * 1000);
  assert.equal(sends.length, 1);
  // Re-plan with an identical list (e.g. a background refresh).
  scheduler.update({ contests, reminders: { enabled: true, leadMinutes: 15 } });
  timers.tick(60 * 60 * 1000);
  assert.equal(sends.length, 2);
  assert.match(sends[1].body, /CF/);
  timers.tick(2 * 60 * 60 * 1000);
  assert.equal(sends.length, 2);
});

test("收藏过滤只提醒已收藏比赛", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  const contests = [
    makeContest("cf1", "codeforces", "2026-08-01T01:00:00Z", "CF"),
    makeContest("ac1", "atcoder", "2026-08-01T01:00:00Z", "ATC"),
  ];
  scheduler.update({
    contests,
    reminders: { enabled: true, leadMinutes: 15 },
    favoriteKeys: new Set(["codeforces:cf1"]),
  });
  timers.tick(45 * 60 * 1000);
  assert.equal(sends.length, 1);
  assert.match(sends[0].body, /CF/);
  timers.tick(2 * 60 * 60 * 1000);
  assert.equal(sends.length, 1);
});

test("stop 清除待触发的定时器", () => {
  const timers = createFakeTimers(Date.parse("2026-08-01T00:00:00Z"));
  const sends = [];
  const scheduler = makeScheduler(timers, sends);
  scheduler.update({
    contests: [makeContest("cf1", "codeforces", "2026-08-01T01:00:00Z")],
    reminders: { enabled: true, leadMinutes: 15 },
  });
  assert.equal(timers.pendingCount(), 1);
  scheduler.stop();
  assert.equal(timers.pendingCount(), 0);
  timers.tick(2 * 60 * 60 * 1000);
  assert.equal(sends.length, 0);
});
