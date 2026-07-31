import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

const {
  isSafeExternalUrl,
  openExternal,
} = require("../.test-dist/features/contests/openContest.js");

test("isSafeExternalUrl 仅放行 http/https", () => {
  assert.equal(isSafeExternalUrl("https://codeforces.com/contests/1"), true);
  assert.equal(isSafeExternalUrl("http://example.com/x"), true);

  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalUrl("data:text/html,<script>1</script>"), false);
  assert.equal(isSafeExternalUrl("file:///C:/Windows/system32"), false);
  assert.equal(isSafeExternalUrl("/contests/1"), false);
  assert.equal(isSafeExternalUrl("codeforces.com/contests/1"), false);
  assert.equal(isSafeExternalUrl(""), false);
  assert.equal(isSafeExternalUrl(null), false);
  assert.equal(isSafeExternalUrl(42), false);
});

test("浏览器环境走 window.open 且带 noopener", () => {
  const calls = [];
  const host = {
    open: (url, target, features) => {
      calls.push({ url, target, features });
      return {};
    },
  };

  const ok = openExternal("https://atcoder.jp/contests/abc999", host);
  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://atcoder.jp/contests/abc999");
  assert.equal(calls[0].target, "_blank");
  assert.equal(calls[0].features, "noopener,noreferrer");
});

test("非法 URL 直接拒绝且不触碰任何打开路径", () => {
  let opened = 0;
  let invoked = 0;
  const host = {
    open: () => {
      opened += 1;
      return {};
    },
    __TAURI_INTERNALS__: {
      invoke: async () => {
        invoked += 1;
      },
    },
  };

  assert.equal(openExternal("javascript:alert(1)", host), false);
  assert.equal(opened, 0);
  assert.equal(invoked, 0);
});

test("Tauri 环境优先走 opener 插件", () => {
  const invokes = [];
  let opened = 0;
  const host = {
    open: () => {
      opened += 1;
      return {};
    },
    __TAURI_INTERNALS__: {
      invoke: async (command, payload) => {
        invokes.push({ command, payload });
      },
    },
  };

  const ok = openExternal("https://ac.nowcoder.com/acm/contest/1", host);
  assert.equal(ok, true);
  assert.equal(invokes.length, 1);
  assert.equal(invokes[0].command, "plugin:opener|open_url");
  assert.deepEqual(invokes[0].payload, {
    url: "https://ac.nowcoder.com/acm/contest/1",
  });
  assert.equal(opened, 0);
});

test("Tauri invoke 失败时回退浏览器打开", async () => {
  let opened = 0;
  const host = {
    open: () => {
      opened += 1;
      return {};
    },
    __TAURI_INTERNALS__: {
      invoke: () => Promise.reject(new Error("plugin missing")),
    },
  };

  const ok = openExternal("https://codeforces.com/contests/2", host);
  assert.equal(ok, true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(opened, 1);
});

test("window.open 被拦截或抛错时返回 false", () => {
  const blocked = { open: () => null };
  assert.equal(openExternal("https://example.com/a", blocked), false);

  const throwing = {
    open: () => {
      throw new Error("popup blocked");
    },
  };
  assert.equal(openExternal("https://example.com/b", throwing), false);

  assert.equal(openExternal("https://example.com/c", {}), false);
});
