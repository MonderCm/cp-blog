import assert from "node:assert/strict";
import test from "node:test";

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { HttpClient } = require("../.test-dist/infrastructure/http/client.js");

function requestOptions(signal) {
  return {
    platform: "codeforces",
    operation: "getContests",
    signal,
  };
}

test("成功响应直接返回且不重试", async () => {
  let attempts = 0;
  const client = new HttpClient({
    retries: 2,
    fetchImpl: async () => {
      attempts += 1;
      return new Response("{}", { status: 200 });
    },
  });

  const result = await client.request(
    "https://codeforces.com/api/test",
    requestOptions(),
  );
  assert.equal(result.ok, true);
  assert.equal(attempts, 1);
});

test("404/403 映射为不可重试结构化错误", async () => {
  const notFound = new HttpClient({
    fetchImpl: async () => new Response("", { status: 404 }),
  });
  const forbidden = new HttpClient({
    fetchImpl: async () => new Response("", { status: 403 }),
  });

  const missing = await notFound.request(
    "https://codeforces.com/x",
    requestOptions(),
  );
  const denied = await forbidden.request(
    "https://codeforces.com/x",
    requestOptions(),
  );
  assert.equal(missing.error.code, "not_found");
  assert.equal(missing.error.retryable, false);
  assert.equal(denied.error.code, "unauthorized");
  assert.equal(denied.error.retryable, false);
});

test("429 使用 Retry-After 且重试次数有上限", async () => {
  let attempts = 0;
  const waits = [];
  const client = new HttpClient({
    retries: 1,
    fetchImpl: async () => {
      attempts += 1;
      return new Response("", {
        status: 429,
        headers: { "Retry-After": "2" },
      });
    },
    delay: async (milliseconds) => waits.push(milliseconds),
  });

  const result = await client.request(
    "https://codeforces.com/x",
    requestOptions(),
  );
  assert.equal(attempts, 2);
  assert.deepEqual(waits, [2000]);
  assert.equal(result.error.code, "rate_limited");
  assert.equal(result.error.retryAfterSeconds, 2);
});

test("超时和外部取消拥有不同错误码", async () => {
  const never = (_, init) =>
    new Promise((_, reject) => {
      if (init.signal.aborted) {
        reject(init.signal.reason);
        return;
      }
      init.signal.addEventListener("abort", () => reject(init.signal.reason), {
        once: true,
      });
    });
  const timeoutClient = new HttpClient({
    timeoutMs: 5,
    retries: 0,
    fetchImpl: never,
  });
  const timeout = await timeoutClient.request(
    "https://codeforces.com/x",
    requestOptions(),
  );
  assert.equal(timeout.error.code, "timeout");
  assert.equal(timeout.error.retryable, true);

  const controller = new AbortController();
  controller.abort();
  const cancelledClient = new HttpClient({ retries: 0, fetchImpl: never });
  const cancelled = await cancelledClient.request(
    "https://codeforces.com/x",
    requestOptions(controller.signal),
  );
  assert.equal(cancelled.error.code, "cancelled");
  assert.equal(cancelled.error.retryable, false);
});

test("浏览器默认 fetch 在本地开发服务中使用平台代理", async () => {
  const previousWindow = globalThis.window;
  const calls = [];
  const nativeFetch = async (input) => {
    calls.push(String(input));
    return new Response("{}", { status: 200 });
  };
  globalThis.window = {
    fetch: nativeFetch,
    location: new URL("http://127.0.0.1:1420/"),
  };

  try {
    const client = new HttpClient({ retries: 0 });
    const result = await client.request(
      "https://atcoder.jp/contests/",
      requestOptions(),
    );
    assert.equal(result.ok, true);
    assert.deepEqual(calls, [
      "http://127.0.0.1:1420/__oj_proxy/atcoder/contests/",
    ]);
  } finally {
    globalThis.window = previousWindow;
  }
});

test("本地开发代理覆盖 AtCoder Problems 和牛客", async () => {
  const previousWindow = globalThis.window;
  const calls = [];
  globalThis.window = {
    fetch: async (input) => {
      calls.push(String(input));
      return new Response("{}", { status: 200 });
    },
    location: new URL("http://localhost:1421/"),
  };

  try {
    const client = new HttpClient({ retries: 0 });
    await client.request(
      "https://kenkoooo.com/atcoder/resources/problems.json",
      requestOptions(),
    );
    await client.request(
      "https://ac.nowcoder.com/acm/calendar/contest?token=&month=2026-07",
      requestOptions(),
    );
    assert.deepEqual(calls, [
      "http://localhost:1421/__oj_proxy/kenkoooo/atcoder/resources/problems.json",
      "http://localhost:1421/__oj_proxy/nowcoder/acm/calendar/contest?token=&month=2026-07",
    ]);
  } finally {
    globalThis.window = previousWindow;
  }
});

test("Tauri v2 运行时继续使用 tauriFetch", async () => {
  const previousWindow = globalThis.window;
  const commands = [];
  let nativeFetchCalls = 0;
  globalThis.window = {
    fetch: async () => {
      nativeFetchCalls += 1;
      return new Response("{}", { status: 200 });
    },
    __TAURI_INTERNALS__: {
      invoke: async (command) => {
        commands.push(command);
        if (command === "plugin:http|fetch") return 1;
        if (command === "plugin:http|fetch_send") {
          return {
            status: 200,
            statusText: "OK",
            url: "https://atcoder.jp/contests/",
            headers: [],
            rid: 2,
          };
        }
        return null;
      },
    },
  };

  try {
    const client = new HttpClient({ retries: 0 });
    const result = await client.request(
      "https://atcoder.jp/contests/",
      requestOptions(),
    );
    assert.equal(result.ok, true);
    assert.equal(nativeFetchCalls, 0);
    assert.deepEqual(commands.slice(0, 2), [
      "plugin:http|fetch",
      "plugin:http|fetch_send",
    ]);
  } finally {
    globalThis.window = previousWindow;
  }
});
