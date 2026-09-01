import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const navigation = require("../.test-dist/app/navigation.js");

test("导航分区:总览 / OJ 数据组 / 应用中心组", () => {
  assert.deepEqual(
    navigation.NAVIGATION_ITEMS.map((item) => item.id),
    [
      "hub",
      "dashboard",
      "contests",
      "practice",
      "oj-favorites",
      "favorites",
      "apps",
    ],
  );
  assert.deepEqual(
    navigation.NAVIGATION_GROUPS.map((group) => group.title),
    [null, "OJ 数据", "应用中心"],
  );
});

test("哈希路由支持刷新恢复并安全回退到总览", () => {
  assert.equal(navigation.navigationIdFromHash("#/dashboard"), "dashboard");
  assert.equal(navigation.navigationIdFromHash("#practice"), "practice");
  assert.equal(navigation.navigationIdFromHash("#/hub"), "hub");
  assert.equal(navigation.navigationIdFromHash("#/settings"), "hub");
  assert.equal(navigation.navigationIdFromHash("#/unknown"), "hub");
  assert.equal(navigation.navigationIdFromHash(""), "hub");
  assert.equal(navigation.navigationHash("oj-favorites"), "#/oj-favorites");
});
