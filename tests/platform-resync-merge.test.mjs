import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  mergePlatformResync,
} = require("../.test-dist/features/contests/contestMerge.js");
const {
  mergeRatingResync,
} = require("../.test-dist/features/ratings/ratingMerge.js");

function contest(overrides = {}) {
  return {
    id: "1234",
    platform: "codeforces",
    name: "Codeforces Round 900",
    startsAt: "2026-08-01T12:00:00.000Z",
    durationSeconds: 7200,
    url: "https://codeforces.com/contests/1234",
    ...overrides,
  };
}

function failedError() {
  return {
    kind: "network",
    platform: "codeforces",
    message: "timeout",
    retryable: true,
    cause: null,
  };
}

function previousContestResult() {
  return {
    syncedAt: "2026-07-28T00:00:00.000Z",
    contests: [
      contest({ id: "cf-1", platform: "codeforces" }),
      contest({
        id: "abc-1",
        platform: "atcoder",
        startsAt: "2026-08-02T12:00:00.000Z",
      }),
    ],
    platforms: [
      {
        platform: "codeforces",
        status: "success",
        contests: [contest({ id: "cf-1", platform: "codeforces" })],
        error: null,
      },
      {
        platform: "atcoder",
        status: "failed",
        contests: [],
        error: failedError(),
      },
    ],
    hasAnySuccess: true,
    hasFailure: true,
  };
}

test("mergePlatformResync: successful retry replaces only that platform and clears hasFailure", () => {
  const previous = previousContestResult();
  const partial = {
    syncedAt: "2026-07-28T01:00:00.000Z",
    contests: [
      contest({
        id: "abc-2",
        platform: "atcoder",
        startsAt: "2026-07-30T12:00:00.000Z",
      }),
    ],
    platforms: [
      {
        platform: "atcoder",
        status: "success",
        contests: [
          contest({
            id: "abc-2",
            platform: "atcoder",
            startsAt: "2026-07-30T12:00:00.000Z",
          }),
        ],
        error: null,
      },
    ],
    hasAnySuccess: true,
    hasFailure: false,
  };

  const merged = mergePlatformResync(previous, partial, "atcoder");

  assert.equal(merged.syncedAt, "2026-07-28T01:00:00.000Z");
  assert.deepEqual(
    merged.contests.map((c) => c.id),
    ["abc-2", "cf-1"],
    "fresh atcoder contests replace old ones and stay sorted by start time",
  );
  assert.equal(
    merged.platforms.find((p) => p.platform === "atcoder")?.status,
    "success",
  );
  assert.equal(
    merged.platforms.find((p) => p.platform === "codeforces")?.status,
    "success",
    "untouched platform entry is preserved",
  );
  assert.equal(merged.hasAnySuccess, true);
  assert.equal(merged.hasFailure, false);
});

test("mergePlatformResync: failed retry keeps previous contests of other platforms", () => {
  const previous = previousContestResult();
  const partial = {
    syncedAt: "2026-07-28T02:00:00.000Z",
    contests: [],
    platforms: [
      {
        platform: "codeforces",
        status: "failed",
        contests: [],
        error: failedError(),
      },
    ],
    hasAnySuccess: false,
    hasFailure: true,
  };

  const merged = mergePlatformResync(previous, partial, "codeforces");

  assert.deepEqual(
    merged.contests.map((c) => c.id),
    ["cf-1", "abc-1"],
    "a failed retry never wipes previously shown contests",
  );
  assert.equal(
    merged.platforms.find((p) => p.platform === "codeforces")?.status,
    "failed",
  );
  assert.equal(merged.hasAnySuccess, false, "no successful entry remains");
  assert.equal(merged.hasFailure, true);
});

test("mergePlatformResync: partial without the platform entry returns previous unchanged", () => {
  const previous = previousContestResult();
  const partial = {
    syncedAt: "2026-07-28T03:00:00.000Z",
    contests: [],
    platforms: [],
    hasAnySuccess: false,
    hasFailure: false,
  };

  const merged = mergePlatformResync(previous, partial, "nowcoder");
  assert.equal(merged, previous);
});

function ratingEntry(platform, status, overrides = {}) {
  if (status === "success") {
    return {
      platform,
      status,
      rating: {
        identity: { platform, handle: `${platform}-user` },
        current: 1500,
        maximum: 1600,
        rankLabel: null,
        maxRankLabel: null,
        history: [],
      },
      error: null,
      ...overrides,
    };
  }
  return { platform, status, rating: null, error: failedError(), ...overrides };
}

test("mergeRatingResync: successful retry replaces only that platform entry", () => {
  const previous = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    platforms: [
      ratingEntry("codeforces", "success"),
      ratingEntry("atcoder", "failed"),
    ],
    hasAnySuccess: true,
    hasFailure: true,
  };
  const partial = {
    syncedAt: "2026-07-28T01:00:00.000Z",
    platforms: [ratingEntry("atcoder", "success")],
    hasAnySuccess: true,
    hasFailure: false,
  };

  const merged = mergeRatingResync(previous, partial, "atcoder");

  assert.equal(merged.syncedAt, "2026-07-28T01:00:00.000Z");
  assert.equal(
    merged.platforms.find((p) => p.platform === "atcoder")?.status,
    "success",
  );
  assert.equal(
    merged.platforms.find((p) => p.platform === "codeforces")?.rating?.current,
    1500,
    "other platform's rating data is preserved",
  );
  assert.equal(merged.hasFailure, false);
});

test("mergeRatingResync: failed retry keeps other platforms and recomputes flags", () => {
  const previous = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    platforms: [
      ratingEntry("codeforces", "success"),
      ratingEntry("atcoder", "success"),
    ],
    hasAnySuccess: true,
    hasFailure: false,
  };
  const partial = {
    syncedAt: "2026-07-28T01:00:00.000Z",
    platforms: [ratingEntry("codeforces", "failed")],
    hasAnySuccess: false,
    hasFailure: true,
  };

  const merged = mergeRatingResync(previous, partial, "codeforces");

  assert.equal(
    merged.platforms.find((p) => p.platform === "codeforces")?.status,
    "failed",
  );
  assert.equal(
    merged.platforms.find((p) => p.platform === "atcoder")?.status,
    "success",
  );
  assert.equal(merged.hasAnySuccess, true);
  assert.equal(merged.hasFailure, true);
});

test("mergeRatingResync: partial without the platform entry returns previous unchanged", () => {
  const previous = {
    syncedAt: "2026-07-28T00:00:00.000Z",
    platforms: [ratingEntry("codeforces", "success")],
    hasAnySuccess: true,
    hasFailure: false,
  };
  const partial = {
    syncedAt: "2026-07-28T01:00:00.000Z",
    platforms: [],
    hasAnySuccess: false,
    hasFailure: false,
  };

  const merged = mergeRatingResync(previous, partial, "nowcoder");
  assert.equal(merged, previous);
});
