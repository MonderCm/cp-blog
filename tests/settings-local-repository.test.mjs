import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  LocalSettingsRepository,
} = require("../.test-dist/features/settings/localSettingsRepository.js");

class MemoryStorage {
  #map = new Map();
  get length() {
    return this.#map.size;
  }
  clear() {
    this.#map.clear();
  }
  getItem(key) {
    return this.#map.has(key) ? this.#map.get(key) : null;
  }
  setItem(key, value) {
    this.#map.set(key, String(value));
  }
  removeItem(key) {
    this.#map.delete(key);
  }
  key(index) {
    return [...this.#map.keys()][index] ?? null;
  }
}

const SAMPLE = {
  schemaVersion: 1,
  platforms: {
    codeforces: { enabled: true, handle: "  alice  " },
    atcoder: { enabled: false, handle: "" },
    nowcoder: { enabled: true, handle: "bob" },
  },
  contestLookaheadDays: 30,
};

test("空存储返回默认设置", async () => {
  const repo = new LocalSettingsRepository(new MemoryStorage());
  const settings = await repo.get();
  assert.equal(settings.schemaVersion, 1);
  assert.equal(settings.platforms.codeforces.enabled, true);
  assert.equal(settings.platforms.codeforces.handle, "");
  assert.equal(settings.contestLookaheadDays, 7);
});

test("保存后读取返回已规范化的设置并裁剪 handle", async () => {
  const repo = new LocalSettingsRepository(new MemoryStorage());
  await repo.save(SAMPLE);
  const settings = await repo.get();
  assert.equal(settings.platforms.codeforces.handle, "alice");
  assert.equal(settings.platforms.atcoder.enabled, false);
  assert.equal(settings.platforms.nowcoder.handle, "bob");
  assert.equal(settings.contestLookaheadDays, 30);
});

test("损坏数据回退默认设置", async () => {
  const storage = new MemoryStorage();
  storage.setItem("app-settings-v1", "{not-valid-json");
  const repo = new LocalSettingsRepository(storage);
  const settings = await repo.get();
  assert.equal(settings.schemaVersion, 1);
  assert.equal(settings.platforms.codeforces.handle, "");
});
