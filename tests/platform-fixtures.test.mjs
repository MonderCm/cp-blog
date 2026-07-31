import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixturesRoot = path.join(here, "fixtures", "platforms");

async function readJson(...segments) {
  return JSON.parse(
    await readFile(path.join(fixturesRoot, ...segments), "utf8"),
  );
}

test("三平台固定样本完整且不包含真实用户标识", async () => {
  const expected = {
    codeforces: [
      "contests.ok.json",
      "rating.ok.json",
      "submissions.ok.json",
      "user-info.missing.json",
      "user-info.ok.json",
    ],
    atcoder: [
      "contests.ok.html",
      "history.ok.json",
      "history.unrated.json",
      "problems.ok.json",
      "submissions.ok.json",
    ],
    nowcoder: [
      "contests.ok.json",
      "profile.ok.html",
      "rating-history.empty.json",
      "rating-history.ok.json",
      "submissions.ok.json",
    ],
  };

  for (const [platform, names] of Object.entries(expected)) {
    assert.deepEqual(
      (await readdir(path.join(fixturesRoot, platform))).sort(),
      names,
    );
    for (const name of names) {
      const content = await readFile(
        path.join(fixturesRoot, platform, name),
        "utf8",
      );
      assert.doesNotMatch(
        content,
        /Shenyurou|MonderCm|visitor_session|DATABASE_URL|SESSION_SECRET/i,
      );
      if (name.endsWith(".json")) JSON.parse(content);
    }
  }
});

test("平台行为清单覆盖成功、空用户、无 Rating 和主要失败类型", async () => {
  const contract = await readJson("behavior-contract.json");
  const failures = await readJson("failure-cases.json");

  assert.equal(contract.version, 1);
  assert.deepEqual(Object.keys(contract.platforms).sort(), [
    "atcoder",
    "codeforces",
    "nowcoder",
  ]);
  assert.equal(
    contract.targetSemantics.emptyIdentity.includes("not_configured"),
    true,
  );
  assert.equal(
    contract.targetSemantics.unratedUser.includes("rating null"),
    true,
  );
  assert.equal(
    contract.targetSemantics.partialFailure.includes("must not reject"),
    true,
  );
  assert.deepEqual(Object.keys(failures).sort(), [
    "malformed",
    "rateLimited",
    "timeout",
    "unauthorized",
  ]);
  assert.equal(failures.rateLimited.status, 429);
  assert.equal(failures.timeout.retryable, true);
});

test("正常与边界样本保留适配器重构所需的关键字段", async () => {
  const cfUser = await readJson("codeforces", "user-info.ok.json");
  const cfRating = await readJson("codeforces", "rating.ok.json");
  const atcHistory = await readJson("atcoder", "history.ok.json");
  const atcUnrated = await readJson("atcoder", "history.unrated.json");
  const ncHistory = await readJson("nowcoder", "rating-history.ok.json");
  const ncContests = await readJson("nowcoder", "contests.ok.json");

  assert.equal(cfUser.status, "OK");
  assert.equal(typeof cfUser.result[0].maxRating, "number");
  assert.equal(cfRating.result.length, 2);
  assert.equal(atcHistory.filter((item) => item.IsRated).length, 2);
  assert.equal(
    atcUnrated.some((item) => item.IsRated),
    false,
  );
  assert.equal(ncHistory.code, 0);
  assert.equal(
    ncContests.data.filter((item) => item.ojName === "NowCoder").length,
    1,
  );
});
