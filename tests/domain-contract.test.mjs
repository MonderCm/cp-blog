import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const domain = require("../.test-dist/domain/index.js");

function fixtureError(code) {
  return {
    code,
    platform: "codeforces",
    operation: "getRating",
    message: code,
    retryable: code === "timeout" || code === "rate_limited",
    status: code === "rate_limited" ? 429 : null,
    retryAfterSeconds: code === "rate_limited" ? 60 : null,
    cause: null,
  };
}

test("平台和能力集合在 V1 保持稳定", () => {
  assert.deepEqual(domain.PLATFORM_IDS, ["codeforces", "atcoder", "nowcoder"]);
  assert.deepEqual(domain.PLATFORM_CAPABILITIES, [
    "profile",
    "rating",
    "ratingHistory",
    "submissions",
    "contests",
  ]);
});

test("Result 明确区分成功数据和结构化错误", () => {
  assert.deepEqual(domain.ok({ current: null }), {
    ok: true,
    value: { current: null },
  });
  assert.deepEqual(domain.err(fixtureError("not_found")), {
    ok: false,
    error: fixtureError("not_found"),
  });
});

test("限流与超时保留重试元信息，而不是伪装为空数据", () => {
  const rateLimited = domain.err(fixtureError("rate_limited"));
  const timeout = domain.err(fixtureError("timeout"));

  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.error.status, 429);
  assert.equal(rateLimited.error.retryAfterSeconds, 60);
  assert.equal(timeout.error.retryable, true);
});
