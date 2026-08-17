import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function moduleFrom(relativePath) {
  return Promise.resolve(require(`../.test-dist/${relativePath}`));
}

test("Content-Length 校验拒绝缺失、非法和过大值", async () => {
  const { checkContentLength } = await moduleFrom("content-length.js");
  assert.deepEqual(checkContentLength(null, 10, true), {
    ok: false,
    status: 411,
    error: "请求必须提供 Content-Length",
  });
  assert.equal(checkContentLength(null, 10, false).ok, true);
  assert.equal(checkContentLength("-1", 10).status, 411);
  assert.equal(checkContentLength("abc", 10).status, 411);
  assert.equal(checkContentLength("11", 10).status, 413);
  assert.equal(checkContentLength("10", 10).ok, true);
});

test("有界缓存按 TTL 和容量淘汰", async () => {
  const { BoundedCache } = await moduleFrom("bounded-cache.js");
  const cache = new BoundedCache(2, 1000);
  cache.set("a", 1);
  cache.set("b", 2);
  cache.set("c", 3);
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.get("b"), 2);
  assert.equal(cache.get("c"), 3);

  const originalNow = Date.now;
  let now = originalNow();
  Date.now = () => now;
  try {
    cache.set("short", 4, 5);
    now += 6;
    assert.equal(cache.get("short"), undefined);
  } finally {
    Date.now = originalNow;
  }
});

test("上海时区跨日转换保持日期和时间一致", async () => {
  const {
    formatShanghaiDate,
    formatShanghaiDateTime,
    shanghaiDateTimeToEpoch,
    addIsoDateDays,
  } = await moduleFrom("date-time.js");
  const result = formatShanghaiDateTime("2026-07-27T16:30:00.000Z");
  assert.deepEqual(result, { date: "2026-07-28", time: "00:30" });
  assert.equal(
    new Date(shanghaiDateTimeToEpoch("2026-07-28", "00:30")).toISOString(),
    "2026-07-27T16:30:00.000Z",
  );
  assert.equal(
    formatShanghaiDate(new Date("2026-07-30T17:00:00.000Z")),
    "2026-07-31",
  );
  assert.equal(
    formatShanghaiDate(new Date("2026-07-30T15:59:00.000Z")),
    "2026-07-30",
  );
  assert.equal(addIsoDateDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addIsoDateDays("2026-01-01", -1), "2025-12-31");
});

test("AtCoder 分数映射为完整可理解的段位文案", async () => {
  const { getAtCRank, formatAtCRank } = await moduleFrom("atc-rank.js");
  assert.equal(getAtCRank(1221), "水色段位");
  assert.equal(getAtCRank(800), "绿色段位");
  assert.equal(formatAtCRank("水"), "水色段位");
  assert.equal(formatAtCRank("unrated"), "unrated");
});

test("比赛报名桥接只接受请求内合法三态结果", async () => {
  const { contestRegistrationId, normalizeRegistrationResults } =
    await moduleFrom("contest-registration.js");
  assert.equal(
    contestRegistrationId("Codeforces", "https://codeforces.com/contests/2248"),
    "cf:2248",
  );
  assert.equal(
    contestRegistrationId("AtCoder", "https://atcoder.jp/contests/abc469"),
    "atc:abc469",
  );
  assert.equal(
    contestRegistrationId(
      "牛客网",
      "https://ac.nowcoder.com/acm/contest/138240",
    ),
    "nc:138240",
  );

  const results = normalizeRegistrationResults(
    new Set(["cf:2248", "atc:abc469"]),
    [
      { id: "cf:2248", status: "registered", checkedAt: 123 },
      { id: "atc:abc469", status: "not-sure" },
      { id: "nc:138240", status: "unregistered" },
      { id: "cf:2248", status: "unregistered" },
    ],
    456,
  );
  assert.deepEqual(results, [
    { id: "cf:2248", status: "registered", checkedAt: 123 },
  ]);
});

test("数据库短暂连接错误会有限重试，业务错误不会重试", async () => {
  const { isTransientDatabaseError, withTransientDatabaseRetry } =
    await moduleFrom("database-retry.js");
  assert.equal(
    isTransientDatabaseError({ errorCode: "P1001", message: "unreachable" }),
    true,
  );
  assert.equal(
    isTransientDatabaseError({
      message: "Error opening a TLS connection: EOF",
    }),
    true,
  );
  assert.equal(
    isTransientDatabaseError({ code: "P2002", message: "unique" }),
    false,
  );

  let attempts = 0;
  const result = await withTransientDatabaseRetry(
    async () => {
      attempts += 1;
      if (attempts < 3) throw { errorCode: "P1001", message: "temporary" };
      return "ok";
    },
    3,
    0,
  );
  assert.equal(result, "ok");
  assert.equal(attempts, 3);

  attempts = 0;
  await assert.rejects(() =>
    withTransientDatabaseRetry(
      async () => {
        attempts += 1;
        throw { code: "P2002", message: "unique" };
      },
      3,
      0,
    ),
  );
  assert.equal(attempts, 1);
});
