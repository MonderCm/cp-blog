import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const theme = require("../.test-dist/app/theme.js");

test("主题只接受 midnight / mint 两个 id", () => {
  assert.equal(theme.isTheme("midnight"), true);
  assert.equal(theme.isTheme("mint"), true);
  assert.equal(theme.isTheme("light"), false);
  assert.equal(theme.isTheme("dark"), false);
  assert.equal(theme.isTheme("system"), false);
  assert.equal(theme.isTheme(null), false);
});

test("历史主题按明暗迁移,无效或缺失回落 midnight", () => {
  assert.equal(theme.readStoredTheme({ getItem: () => null }), "midnight");
  assert.equal(theme.readStoredTheme({ getItem: () => "system" }), "midnight");
  assert.equal(
    theme.readStoredTheme({ getItem: () => "midnight" }),
    "midnight",
  );
  assert.equal(theme.readStoredTheme({ getItem: () => "mint" }), "mint");
  assert.equal(theme.readStoredTheme({ getItem: () => "light" }), "mint");
  assert.equal(theme.readStoredTheme({ getItem: () => "dark" }), "midnight");
  assert.equal(
    theme.readStoredTheme({ getItem: () => "vercel-light" }),
    "mint",
  );
  assert.equal(
    theme.readStoredTheme({ getItem: () => "tokyo-night" }),
    "midnight",
  );
});

test("主题应用同时更新 data-theme 与 color-scheme", () => {
  const root = { dataset: {}, style: {} };
  theme.applyTheme("midnight", root);
  assert.equal(root.dataset.theme, "midnight");
  assert.equal(root.style.colorScheme, "dark");
  theme.applyTheme("mint", root);
  assert.equal(root.dataset.theme, "mint");
  assert.equal(root.style.colorScheme, "light");
});
