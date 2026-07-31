import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  CodeforcesAdapter,
} = require("../.test-dist/platforms/codeforces/adapter.js");
const {
  AtCoderAdapter,
} = require("../.test-dist/platforms/atcoder/adapter.js");
const {
  NowCoderAdapter,
} = require("../.test-dist/platforms/nowcoder/adapter.js");

// A token that only exists inside raw platform responses. If it ever appears
// in a domain Result (error or value), the adapter leaked the raw payload.
const LEAK = "__LEAK_MARKER__";
const LEAK_VALUE = "RAW_SECRET_PAYLOAD_9f3c2a";

function okJson(value) {
  return { ok: true, value: Response.json(value) };
}

function okHtml(value) {
  return { ok: true, value: new Response(value, { status: 200 }) };
}

function okBadJson() {
  return { ok: true, value: new Response("<<<not-json", { status: 200 }) };
}

function errResult(code, platform, operation) {
  return {
    ok: false,
    error: {
      code,
      platform,
      operation,
      message: `${operation} failed`,
      retryable: code === "network" || code === "timeout",
      status: null,
      retryAfterSeconds: null,
      cause: null,
    },
  };
}

// A fake HttpClient that returns pre-programmed Results<Response>.
class LeakHttp {
  constructor(routes) {
    this.routes = routes;
    this.urls = [];
  }

  async request(url, options) {
    this.urls.push(url);
    const route = Object.entries(this.routes).find(([part]) =>
      url.includes(part),
    );
    if (!route) {
      throw new Error(`Missing fixture route for ${url}`);
    }
    const produced = route[1](url, options);
    assert.ok("ok" in produced, `route ${route[0]} must return a Result`);
    return produced;
  }
}

function assertSerializable(value, label) {
  assert.doesNotThrow(
    () => JSON.parse(JSON.stringify(value)),
    `${label} must be JSON-serializable (no Response/DOM/function leakage)`,
  );
}

function assertNoLeak(serialized, label) {
  assert.equal(
    serialized.includes(LEAK_VALUE),
    false,
    `${label} leaked raw platform payload into business layer`,
  );
}

function assertErrorContract(result, label) {
  assert.equal(result.ok, false, `${label} should return an error Result`);
  assert.equal(result.error.cause, null, `${label} must not carry raw cause`);
  const serialized = JSON.stringify(result.error);
  assertSerializable(result.error, `${label} error`);
  assertNoLeak(serialized, `${label} error`);
  for (const key of [
    "code",
    "platform",
    "operation",
    "message",
    "retryable",
    "status",
    "retryAfterSeconds",
  ]) {
    assert.ok(key in result.error, `${label} error missing field ${key}`);
  }
}

test("Codeforces invalid envelope 不泄漏原始响应", async () => {
  const http = new LeakHttp({
    "user.info": () =>
      okJson({
        status: "FAILED",
        comment: "boom",
        [LEAK]: LEAK_VALUE,
        extra: { nested: LEAK_VALUE },
      }),
  });
  const adapter = new CodeforcesAdapter(http);
  const result = await adapter.getProfile("fixture_user");
  assertErrorContract(result, "Codeforces getProfile invalid envelope");
});

test("Codeforces 非法 JSON 返回结构化错误且不泄漏", async () => {
  const http = new LeakHttp({ "user.info": () => okBadJson() });
  const adapter = new CodeforcesAdapter(http);
  const result = await adapter.getProfile("fixture_user");
  assertErrorContract(result, "Codeforces getProfile bad json");
});

test("AtCoder 非法历史结构 不泄漏原始响应", async () => {
  const http = new LeakHttp({
    "history/json": () =>
      okJson({ [LEAK]: LEAK_VALUE, unexpected: LEAK_VALUE }),
  });
  const adapter = new AtCoderAdapter(http);
  const result = await adapter.getRatingHistory("fixture_user");
  assertErrorContract(result, "AtCoder getRatingHistory invalid shape");
});

test("AtCoder 非法 JSON 返回结构化错误且不泄漏", async () => {
  const http = new LeakHttp({ "history/json": () => okBadJson() });
  const adapter = new AtCoderAdapter(http);
  const result = await adapter.getRatingHistory("fixture_user");
  assertErrorContract(result, "AtCoder getRatingHistory bad json");
});

test("牛客 非法信封 不泄漏原始响应", async () => {
  const http = new LeakHttp({
    "rating-history": () =>
      okJson({
        code: 1,
        msg: "fail",
        [LEAK]: LEAK_VALUE,
        data: { secret: LEAK_VALUE },
      }),
  });
  const adapter = new NowCoderAdapter(http);
  const result = await adapter.getRatingHistory("fixture_user");
  assertErrorContract(result, "NowCoder getRatingHistory invalid envelope");
});

test("牛客 非法 JSON 返回结构化错误且不泄漏", async () => {
  const http = new LeakHttp({ "rating-history": () => okBadJson() });
  const adapter = new NowCoderAdapter(http);
  const result = await adapter.getRatingHistory("fixture_user");
  assertErrorContract(result, "NowCoder getRatingHistory bad json");
});

test("Codeforces 成功结果只含领域字段，丢弃原始字段", async () => {
  const http = new LeakHttp({
    "user.info": () =>
      okJson({
        status: "OK",
        result: [
          {
            handle: "fixture_user",
            rating: 1542,
            maxRating: 1678,
            rank: "candidate master",
            maxRank: "master",
            titlePhoto: "//img.example/a.png",
            avatar: "//img.example/b.png",
            [LEAK]: LEAK_VALUE,
          },
        ],
      }),
  });
  const adapter = new CodeforcesAdapter(http);
  const result = await adapter.getProfile("fixture_user");
  assert.equal(result.ok, true);
  assertSerializable(result.value, "Codeforces profile value");
  const serialized = JSON.stringify(result.value);
  assertNoLeak(serialized, "Codeforces profile value");
  assert.equal(result.value.identity.platform, "codeforces");
  assert.equal(result.value.identity.handle, "fixture_user");
  assert.equal(
    result.value.profileUrl,
    "https://codeforces.com/profile/fixture_user",
  );
  assert.equal(
    "rating" in result.value,
    false,
    "raw rating field must not leak",
  );
});

test("任一平台异常时其他平台仍可正常返回，且不抛异常", async () => {
  const cfHttp = new LeakHttp({
    "user.info": () =>
      okJson({
        status: "OK",
        result: [
          {
            handle: "fixture_user",
            rating: 1542,
            maxRating: 1678,
            rank: "candidate master",
            maxRank: "master",
            titlePhoto: "//img.example/a.png",
          },
        ],
      }),
    "user.rating": () =>
      okJson({
        status: "OK",
        result: [
          {
            contestId: 1001,
            contestName: "A",
            ratingUpdateTimeSeconds: 1700000000,
            newRating: 1542,
            rank: 5,
          },
        ],
      }),
  });
  const ncHttp = new LeakHttp({
    profile: () =>
      okHtml('<div class="coder-name" data-title="fixture_user"></div>'),
    "rating-history": () =>
      okJson({
        code: 0,
        data: [{ time: "2023-01-01T00:00:00Z", rating: 1500 }],
      }),
  });
  const offline = {
    async request() {
      return errResult("network", "atcoder", "getRatingHistory");
    },
  };

  const adapters = [
    new CodeforcesAdapter(cfHttp),
    new AtCoderAdapter(offline),
    new NowCoderAdapter(ncHttp),
  ];

  const results = await Promise.all(
    adapters.map((adapter) =>
      adapter.getRating("fixture_user").catch((error) => ({
        ok: false,
        error: { code: "unknown", message: String(error) },
      })),
    ),
  );

  assert.equal(results.length, 3);
  assert.equal(results[0].ok, true, "Codeforces should still succeed");
  assert.equal(results[1].ok, false, "AtCoder offline should fail gracefully");
  assert.equal(results[1].error.code, "network");
  assert.equal(results[2].ok, true, "NowCoder should still succeed");
});
