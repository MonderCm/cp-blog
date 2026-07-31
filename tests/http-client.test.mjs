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
