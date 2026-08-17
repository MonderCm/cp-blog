import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  formatContestDate,
  formatContestTime,
  formatContestWeekday,
  formatContestDateTime,
  formatContestDuration,
  formatRelativeStart,
  formatSyncedAt,
  PLATFORM_LABELS,
} = require("../.test-dist/features/contests/contestView.js");

const UTC = "UTC";
const dateFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  year: "numeric",
  month: "long",
  day: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const weekdayFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  weekday: "short",
});
const syncedFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: UTC,
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const ISO = "2030-01-03T09:30:00.000Z";

test("日期/时间/星期按 UTC 本地化且确定", () => {
  assert.equal(formatContestDate(ISO), dateFmt.format(new Date(ISO)));
  assert.equal(formatContestTime(ISO), timeFmt.format(new Date(ISO)));
  assert.equal(formatContestWeekday(ISO), weekdayFmt.format(new Date(ISO)));
  assert.equal(
    formatContestDateTime(ISO),
    `${dateFmt.format(new Date(ISO))} ${timeFmt.format(new Date(ISO))}`,
  );
});

test("时长按小时/分钟格式化", () => {
  assert.equal(formatContestDuration(7200), "2 小时");
  assert.equal(formatContestDuration(5400), "1 小时 30 分钟");
  assert.equal(formatContestDuration(6000), "1 小时 40 分钟");
  assert.equal(formatContestDuration(600), "10 分钟");
  assert.equal(formatContestDuration(0), "时长未知");
  assert.equal(formatContestDuration(-100), "时长未知");
  assert.equal(formatContestDuration(Number.NaN), "时长未知");
});

test("最后同步时间对 null 与非法值回退", () => {
  assert.equal(formatSyncedAt(null), "尚未同步");
  assert.equal(formatSyncedAt("not-a-date"), "尚未同步");
  assert.equal(
    formatSyncedAt(ISO),
    `最后同步：${syncedFmt.format(new Date(ISO))}`,
  );
});

test("相对开赛时间只对临近与进行中的比赛给出提示", () => {
  const start = Date.parse(ISO);
  const duration = 7200;
  const end = start + duration * 1000;

  assert.equal(formatRelativeStart(ISO, duration, start), "进行中");
  assert.equal(formatRelativeStart(ISO, duration, end), "进行中");
  assert.equal(formatRelativeStart(ISO, duration, start - 30_000), "即将开始");
  assert.equal(
    formatRelativeStart(ISO, duration, start - 5 * 60_000),
    "5 分钟后",
  );
  assert.equal(
    formatRelativeStart(ISO, duration, start - 3 * 3_600_000),
    "3 小时后",
  );
  assert.equal(formatRelativeStart(ISO, duration, end + 1), null, "已结束");
  assert.equal(
    formatRelativeStart(ISO, duration, start - 24 * 3_600_000),
    null,
    "距开赛超过 24 小时不显示",
  );
  assert.equal(formatRelativeStart("not-a-date", duration, start), null);
});

test("平台标签覆盖三个 V1 平台", () => {
  assert.deepEqual(Object.keys(PLATFORM_LABELS).sort(), [
    "atcoder",
    "codeforces",
    "nowcoder",
  ]);
  assert.equal(PLATFORM_LABELS.codeforces, "Codeforces");
  assert.equal(PLATFORM_LABELS.nowcoder, "牛客");
});
