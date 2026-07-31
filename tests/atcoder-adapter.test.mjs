import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  AtCoderAdapter,
} = require("../.test-dist/platforms/atcoder/adapter.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures", "platforms", "atcoder");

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

test("AtCoder rating/history 仅保留 rated 场次并输出完整段位", async () => {
  const http = new FixtureHttp({
    "/history/json": await jsonFixture("history.ok.json"),
  });
  const adapter = new AtCoderAdapter(http);
  const result = await adapter.getRating("fixture_atc_user");
  assert.equal(result.value.current, 1221);
  assert.equal(result.value.maximum, 1221);
  assert.equal(result.value.rankLabel, "水色段位");
  assert.equal(result.value.history.length, 2);
  assert.equal(result.value.history[1].contestId, "fixture002");
});

test("AtCoder submissions 合并题目名并转换 verdict", async () => {
  const http = new FixtureHttp({
    "/user/submissions": await jsonFixture("submissions.ok.json"),
    "/resources/problems.json": await jsonFixture("problems.ok.json"),
  });
  const adapter = new AtCoderAdapter(http);
  const result = await adapter.getSubmissions("fixture_atc_user");
  assert.equal(result.value[0].problemName, "A. Fixture Choice");
  assert.equal(result.value[0].verdict, "accepted");
  assert.equal(result.value[0].score, 100);
});

test("AtCoder contests 从固定 HTML 转换并按范围过滤", async () => {
  const http = new FixtureHttp({
    "/contests/": await textFixture("contests.ok.html"),
  });
  const adapter = new AtCoderAdapter(http);
  const result = await adapter.getContests({
    from: "2029-01-01T00:00:00.000Z",
    to: "2031-01-01T00:00:00.000Z",
  });
  assert.equal(result.value.length, 1);
  assert.equal(result.value[0].id, "fixture100");
  assert.equal(result.value[0].durationSeconds, 6000);
});

test("AtCoder profile 明确 unsupported，空 Handle 不联网", async () => {
  const http = new FixtureHttp({});
  const adapter = new AtCoderAdapter(http);
  const profile = await adapter.getProfile("fixture");
  const empty = await adapter.getRating("");
  assert.equal(profile.error.code, "unsupported");
  assert.equal(empty.error.code, "not_configured");
  assert.equal(http.urls.length, 0);
});
