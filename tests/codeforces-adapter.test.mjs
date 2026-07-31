import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  CodeforcesAdapter,
} = require("../.test-dist/platforms/codeforces/adapter.js");
const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures", "platforms", "codeforces");

async function fixture(name) {
  return JSON.parse(await readFile(path.join(fixtures, name), "utf8"));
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
    return { ok: true, value: Response.json(route[1]) };
  }
}

test("Codeforces profile/rating/history 转换为统一领域模型", async () => {
  const http = new FixtureHttp({
    "user.info": await fixture("user-info.ok.json"),
    "user.rating": await fixture("rating.ok.json"),
  });
  const adapter = new CodeforcesAdapter(http);
  const profile = await adapter.getProfile("fixture_cf_user");
  const rating = await adapter.getRating("fixture_cf_user");

  assert.equal(profile.ok, true);
  assert.equal(profile.value.identity.platform, "codeforces");
  assert.match(profile.value.profileUrl, /fixture_cf_user$/);
  assert.equal(rating.value.current, 1542);
  assert.equal(rating.value.maximum, 1678);
  assert.equal(rating.value.history.length, 2);
  assert.equal(rating.value.history[1].contestId, "1002");
});

test("Codeforces submissions 和 contests 标准化并过滤范围", async () => {
  const http = new FixtureHttp({
    "user.status": await fixture("submissions.ok.json"),
    "contest.list": await fixture("contests.ok.json"),
  });
  const adapter = new CodeforcesAdapter(http);
  const submissions = await adapter.getSubmissions("fixture_cf_user", {
    limit: 100,
  });
  const contests = await adapter.getContests({
    from: "2029-01-01T00:00:00.000Z",
    to: "2031-01-01T00:00:00.000Z",
  });

  assert.equal(submissions.value[0].verdict, "accepted");
  assert.equal(submissions.value[0].difficulty, 1200);
  assert.deepEqual(submissions.value[0].tags, ["implementation"]);
  assert.equal(contests.value.length, 1);
  assert.equal(contests.value[0].id, "2001");
});

test("空 Handle 不联网，失败 envelope 不伪装成功", async () => {
  const http = new FixtureHttp({
    "user.info": await fixture("user-info.missing.json"),
  });
  const adapter = new CodeforcesAdapter(http);
  const empty = await adapter.getProfile("");
  assert.equal(empty.error.code, "not_configured");
  assert.equal(http.urls.length, 0);

  const missing = await adapter.getProfile("fixture_missing");
  assert.equal(missing.ok, false);
  assert.equal(missing.error.code, "invalid_response");
});
