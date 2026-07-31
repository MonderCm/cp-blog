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
    from: "2029-01-01T00:00:00.000Z",
    to: "2031-01-01T00:00:00.000Z",
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.length, 1);
  assert.equal(result.value[0].id, "3001");
  assert.equal(result.value[0].durationSeconds, 7200);
  assert.equal(result.value[0].url, "https://ac.nowcoder.com/acm/contest/3001");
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

test("牛客主页身份不匹配返回结构化 invalid_response", async () => {
  const http = new FixtureHttp({
    "/profile/": '<div class="coder-name" data-title="other_uid"></div>',
    "rating-history": await jsonFixture("rating-history.empty.json"),
  });
  const result = await new NowCoderAdapter(http).getRating("fixture_nc_user");
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "invalid_response");
});
