import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const theme = require("../.test-dist/app/theme.js");

test("主题只接受明确的浅色和深色值", () => {
  assert.equal(theme.isTheme("light"), true);
  assert.equal(theme.isTheme("dark"), true);
  assert.equal(theme.isTheme("system"), false);
  assert.equal(theme.isTheme(null), false);
});

test("无存储值或损坏值时稳定回退深色主题", () => {
  assert.equal(theme.readStoredTheme({ getItem: () => null }), "dark");
  assert.equal(theme.readStoredTheme({ getItem: () => "system" }), "dark");
  assert.equal(theme.readStoredTheme({ getItem: () => "light" }), "light");
});

test("主题应用同时更新 data-theme 与 color-scheme", () => {
  const root = { dataset: {}, style: {} };
  theme.applyTheme("light", root);
  assert.equal(root.dataset.theme, "light");
  assert.equal(root.style.colorScheme, "light");
});
