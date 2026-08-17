import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  NowCoderAdapter,
} = require("../.test-dist/platforms/nowcoder/adapter.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures", "platforms", "nowcoder");

async function textFixture(name) {
  return readFile(path.join(fixtures, name), "utf8");
}

async function jsonFixture(name) {
  return JSON.parse(await textFixture(name));
}

class FixtureHttp {
  constructor(routes) {
    this.routes = routes;
    this.urls = [];
  }

  async request(url) {
    this.urls.push(url);
    const route = Object.entries(this.routes).find(([part]) =>
      url.includes(part),
    );
    if (!route) throw new Error(`Missing fixture route for ${url}`);
    const value = route[1];
    return {
      ok: true,
      value:
        typeof value === "string"
          ? new Response(value, { status: 200 })
          : Response.json(value),
    };
  }
}

test("牛客 rating 合并主页与历史并保留 UID 身份", async () => {
  const http = new FixtureHttp({
    "/profile/": await textFixture("profile.ok.html"),
    "rating-history": await jsonFixture("rating-history.ok.json"),
  });
  const adapter = new NowCoderAdapter(http);
  const result = await adapter.getRating("fixture_nc_user");

  assert.equal(result.ok, true);
  assert.equal(result.value.identity.handle, "fixture_nc_user");
  assert.equal(result.value.current, 1326);
  assert.equal(result.value.maximum, 1326);
  assert.equal(result.value.rankLabel, "pupil");
  assert.equal(result.value.history.length, 2);
});

test("牛客历史 time 为毫秒/秒时间戳时同样解析", async () => {
  const http = new FixtureHttp({
    "/profile/": await textFixture("profile.ok.html"),
    "rating-history": {
      code: 0,
      data: [
        { time: Date.parse("2026-01-10T12:00:00.000Z"), rating: 1188 },
        { time: String(Date.parse("2026-03-15T12:00:00.000Z")), rating: 1326 },
        {
          time: Math.floor(Date.parse("2026-05-01T12:00:00.000Z") / 1000),
          rating: 1400,
        },
      ],
    },
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");

  assert.equal(result.ok, true);
  assert.equal(result.value.history.length, 3);
  assert.deepEqual(
    result.value.history.map((point) => point.occurredAt),
    [
      "2026-01-10T12:00:00.000Z",
      "2026-03-15T12:00:00.000Z",
      "2026-05-01T12:00:00.000Z",
    ],
  );
});

test("牛客无历史时 Rating 可为 null 而不是零值", async () => {
  const html = '<div class="coder-name" data-title="fixture_nc_user"></div>';
  const http = new FixtureHttp({
    "/profile/": html,
    "rating-history": await jsonFixture("rating-history.empty.json"),
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");

  assert.equal(result.value.current, null);
  assert.equal(result.value.maximum, null);
  assert.equal(result.value.rankLabel, null);
});

test("牛客日历过滤其他 OJ 并转换持续时间", async () => {
  const http = new FixtureHttp({
    "/calendar/contest": await jsonFixture("contests.ok.json"),
  });
  const result = await new NowCoderAdapter(http).getContests({
    from: "2030-01-01T00:00:00.000Z",
    to: "2030-01-31T23:59:59.999Z",
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.length, 1);
  assert.equal(result.value[0].id, "3001");
  assert.equal(result.value[0].durationSeconds, 7200);
  assert.equal(result.value[0].url, "https://ac.nowcoder.com/acm/contest/3001");
});

test("牛客日历跨月查询并按比赛 ID 去重", async () => {
  const http = new FixtureHttp({
    "month=2030-01": {
      code: 0,
      data: [
        {
          ojName: "NowCoder",
          contestName: "January Contest",
          startTime: Date.parse("2030-01-31T23:00:00.000Z"),
          endTime: Date.parse("2030-02-01T01:00:00.000Z"),
          contestId: 4001,
        },
      ],
    },
    "month=2030-02": {
      code: 0,
      data: [
        {
          ojName: "NowCoder",
          contestName: "January Contest",
          startTime: Date.parse("2030-01-31T23:00:00.000Z"),
          endTime: Date.parse("2030-02-01T01:00:00.000Z"),
          contestId: 4001,
        },
        {
          ojName: "NowCoder",
          contestName: "February Contest",
          startTime: Date.parse("2030-02-01T23:00:00.000Z"),
          endTime: Date.parse("2030-02-02T01:00:00.000Z"),
          contestId: 4002,
        },
      ],
    },
  });
  const result = await new NowCoderAdapter(http).getContests({
    from: "2030-01-31T00:00:00.000Z",
    to: "2030-02-02T23:59:59.999Z",
  });

  assert.equal(result.ok, true);
  assert.deepEqual(
    result.value.map((contest) => contest.id),
    ["4001", "4002"],
  );
  assert.deepEqual(http.urls, [
    "https://ac.nowcoder.com/acm/calendar/contest?token=&month=2030-01",
    "https://ac.nowcoder.com/acm/calendar/contest?token=&month=2030-02",
  ]);
});

test("牛客不稳定公开能力明确 unsupported，空 UID 不联网", async () => {
  const http = new FixtureHttp({});
  const adapter = new NowCoderAdapter(http);
  const profile = await adapter.getProfile("fixture_nc_user");
  const submissions = await adapter.getSubmissions("fixture_nc_user");
  const empty = await adapter.getRating("");

  assert.equal(profile.error.code, "unsupported");
  assert.equal(submissions.error.code, "unsupported");
  assert.equal(empty.error.code, "not_configured");
  assert.equal(http.urls.length, 0);
});

test("牛客昵称与 UID 不同时成功，昵称作为展示 handle", async () => {
  const http = new FixtureHttp({
    "/profile/": '<div class="coder-name" data-title="other_uid"></div>',
    "rating-history": await jsonFixture("rating-history.empty.json"),
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");
  assert.equal(result.ok, true);
  assert.equal(result.value.identity.handle, "other_uid");
});

test("牛客主页无昵称但有历史时回退 UID 作为 handle", async () => {
  const http = new FixtureHttp({
    "/profile/": "<html><body>no name here</body></html>",
    "rating-history": await jsonFixture("rating-history.ok.json"),
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");
  assert.equal(result.ok, true);
  assert.equal(result.value.identity.handle, "fixture_nc_user");
  assert.equal(result.value.current, 1326);
});

test("牛客主页无昵称且历史为空时返回 not_found", async () => {
  const http = new FixtureHttp({
    "/profile/": "<html><body>no name here</body></html>",
    "rating-history": await jsonFixture("rating-history.empty.json"),
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "not_found");
});
