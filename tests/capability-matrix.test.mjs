import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const matrix = require("../.test-dist/platforms/capabilityMatrix.js");
const {
  CodeforcesAdapter,
} = require("../.test-dist/platforms/codeforces/adapter.js");
const {
  AtCoderAdapter,
} = require("../.test-dist/platforms/atcoder/adapter.js");
const {
  NowCoderAdapter,
} = require("../.test-dist/platforms/nowcoder/adapter.js");

const unusedHttp = { request: async () => ({ ok: false }) };

test("V1 能力矩阵固定三平台可用能力", () => {
  assert.deepEqual([...matrix.PLATFORM_CAPABILITY_MATRIX.codeforces].sort(), [
    "contests",
    "profile",
    "rating",
    "ratingHistory",
    "submissions",
  ]);
  assert.deepEqual([...matrix.PLATFORM_CAPABILITY_MATRIX.atcoder].sort(), [
    "contests",
    "rating",
    "ratingHistory",
    "submissions",
  ]);
  assert.deepEqual([...matrix.PLATFORM_CAPABILITY_MATRIX.nowcoder].sort(), [
    "contests",
    "rating",
    "ratingHistory",
  ]);
  assert.equal(matrix.supportsCapability("nowcoder", "submissions"), false);
});

test("Adapter 描述符必须与能力矩阵一致", () => {
  for (const Adapter of [CodeforcesAdapter, AtCoderAdapter, NowCoderAdapter]) {
    matrix.validatePlatformDescriptor(new Adapter(unusedHttp).descriptor);
  }

  assert.throws(
    () =>
      matrix.validatePlatformDescriptor({
        id: "nowcoder",
        displayName: "broken",
        identityLabel: "UID",
        capabilities: new Set(["submissions"]),
      }),
    /capability mismatch/,
  );
});

test("不支持、未配置、用户缺失、未参赛、临时失败拥有明确不同语义", () => {
  assert.deepEqual(matrix.PLATFORM_OUTCOME_SEMANTICS.unsupported, {
    errorCode: "unsupported",
    retryable: false,
  });
  assert.deepEqual(matrix.PLATFORM_OUTCOME_SEMANTICS.not_configured, {
    errorCode: "not_configured",
    retryable: false,
  });
  assert.deepEqual(matrix.PLATFORM_OUTCOME_SEMANTICS.not_found, {
    errorCode: "not_found",
    retryable: false,
  });
  assert.deepEqual(matrix.PLATFORM_OUTCOME_SEMANTICS.unrated, {
    errorCode: null,
    retryable: false,
  });
  assert.deepEqual(matrix.PLATFORM_OUTCOME_SEMANTICS.transient_failure, {
    errorCode: "network",
    retryable: true,
  });
});
