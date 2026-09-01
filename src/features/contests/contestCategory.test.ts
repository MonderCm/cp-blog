import assert from "node:assert/strict";
import test from "node:test";

import { categorizeContest, categoryLabel } from "./contestCategory";
import type { Contest } from "../../domain";

function contest(platform: Contest["platform"], name: string): Contest {
  return {
    id: "1",
    platform,
    name,
    startsAt: "2026-09-01T00:00:00Z",
    durationSeconds: 7200,
    url: "https://example.com",
    rated: null,
  };
}

test("Codeforces: Div. 1-4 各归各档", () => {
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Round (Div. 1)")),
    "div1",
  );
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Round 902 (Div. 2)")),
    "div2",
  );
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Round (Div. 3)")),
    "div3",
  );
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Round (Div. 4)")),
    "div4",
  );
});

test("Codeforces: Educational / Global / 其他", () => {
  assert.equal(
    categorizeContest(
      contest("codeforces", "Educational Codeforces Round 169"),
    ),
    "educational",
  );
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Global Round 28")),
    "global",
  );
  assert.equal(
    categorizeContest(contest("codeforces", "Codeforces Good Bye 2025")),
    "other",
  );
});

test("AtCoder: ABC / ARC / AGC / 同类赛", () => {
  assert.equal(categorizeContest(contest("atcoder", "ABC 376")), "abc");
  assert.equal(categorizeContest(contest("atcoder", "abc376")), "abc");
  assert.equal(categorizeContest(contest("atcoder", "ARC 188")), "arc");
  assert.equal(categorizeContest(contest("atcoder", "AGC 072")), "agc");
  assert.equal(
    categorizeContest(contest("atcoder", "AtCoder Heuristic Contest 050")),
    "abc-like",
  );
  assert.equal(
    categorizeContest(contest("atcoder", "Toyota Zone Contest")),
    "other",
  );
});

test("AtCoder: 全称赛名（AtCoder Beginner/Regular/Grand Contest）", () => {
  assert.equal(
    categorizeContest(contest("atcoder", "AtCoder Beginner Contest 474")),
    "abc",
  );
  assert.equal(
    categorizeContest(contest("atcoder", "AtCoder Regular Contest 183")),
    "arc",
  );
  assert.equal(
    categorizeContest(contest("atcoder", "AtCoder Grand Contest 072")),
    "agc",
  );
});

test("牛客: 周赛 / 月赛 / 挑战赛 / 其他", () => {
  assert.equal(
    categorizeContest(contest("nowcoder", "牛客周赛 Round 89")),
    "weekly",
  );
  assert.equal(
    categorizeContest(contest("nowcoder", "牛客月赛 63")),
    "monthly",
  );
  assert.equal(
    categorizeContest(contest("nowcoder", "牛客挑战赛 88")),
    "challenge",
  );
  assert.equal(
    categorizeContest(contest("nowcoder", "小白月赛 100")),
    "monthly",
  );
  assert.equal(
    categorizeContest(contest("nowcoder", "牛客练习赛 140")),
    "other",
  );
});

test("categoryLabel: 正常显示与未知回落", () => {
  assert.equal(categoryLabel("codeforces", "div2"), "Div. 2");
  assert.equal(categoryLabel("atcoder", "abc"), "ABC");
  assert.equal(categoryLabel("nowcoder", "weekly"), "周赛");
  assert.equal(categoryLabel("codeforces", "nope"), "其他");
});
