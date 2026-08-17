import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const navigation = require("../.test-dist/app/navigation.js");

test("四主导航 ID 和顺序保持稳定", () => {
  assert.deepEqual(
    navigation.NAVIGATION_ITEMS.map((item) => item.id),
    ["contests", "dashboard", "practice", "favorites"],
  );
});

test("哈希路由支持刷新恢复并安全回退到比赛页", () => {
  assert.equal(navigation.navigationIdFromHash("#/dashboard"), "dashboard");
  assert.equal(navigation.navigationIdFromHash("#practice"), "practice");
  assert.equal(navigation.navigationIdFromHash("#/settings"), "contests");
  assert.equal(navigation.navigationIdFromHash("#/unknown"), "contests");
  assert.equal(navigation.navigationIdFromHash(""), "contests");
  assert.equal(navigation.navigationHash("favorites"), "#/favorites");
});
