import assert from "node:assert/strict";
import test from "node:test";

import type { Submission } from "../../domain";

import { buildLanguageStats, normalizeLanguage } from "./languageStats";

let seq = 0;

function submission(language: string, overrides: Partial<Submission> = {}) {
  seq += 1;
  return {
    id: `sub-${seq}`,
    identity: { platform: "codeforces" as const, handle: "u" },
    problemId: "p1",
    problemName: "Problem",
    problemUrl: "https://example.com/p1",
    contestId: null,
    submittedAt: "2026-07-28T12:00:00.000Z",
    verdict: "accepted" as const,
    rawVerdict: "OK",
    language,
    score: null,
    difficulty: null,
    tags: [],
    ...overrides,
  };
}

test("normalizeLanguage 折叠 C++ 多版本与编译器变体", () => {
  assert.equal(normalizeLanguage("C++17"), "C++");
  assert.equal(normalizeLanguage("c++20"), "C++");
  assert.equal(normalizeLanguage("GNU C++14"), "C++");
  assert.equal(normalizeLanguage("gcc"), "C++");
  assert.equal(normalizeLanguage("Clang++17 (GCC 9)"), "C++");
});

test("normalizeLanguage 折叠 Python/PyPy 变体", () => {
  assert.equal(normalizeLanguage("Python 3"), "Python");
  assert.equal(normalizeLanguage("python3.8.10"), "Python");
  assert.equal(normalizeLanguage("PyPy 3-64"), "Python");
  assert.equal(normalizeLanguage("pyPy"), "Python");
});

test("normalizeLanguage 折叠 Java 并保留标准语言写法", () => {
  assert.equal(normalizeLanguage("Java 8"), "Java");
  assert.equal(normalizeLanguage("java 11"), "Java");
  assert.equal(normalizeLanguage("rust"), "Rust");
  assert.equal(normalizeLanguage("go 1.21"), "Go");
  assert.equal(normalizeLanguage("c#"), "C#");
  assert.equal(normalizeLanguage("kotlin"), "Kotlin");
  // JavaScript 必须不被 Java 规则吃掉
  assert.equal(normalizeLanguage("JavaScript"), "JavaScript");
});

test("normalizeLanguage 识别 C 并原样保留未知语言", () => {
  assert.equal(normalizeLanguage("C"), "C");
  assert.equal(normalizeLanguage("C11"), "C");
  assert.equal(normalizeLanguage("C (GCC 9.3.0)"), "C");
  // 未知语言 trim 后保留原始大小写
  assert.equal(normalizeLanguage("  Solidity  "), "Solidity");
  assert.equal(normalizeLanguage(" "), "");
});

test("buildLanguageStats 空数组返回空列表", () => {
  assert.deepEqual(buildLanguageStats([]), []);
});

test("buildLanguageStats 计数排序且 pct 保留 1 位小数", () => {
  const submissions = [
    submission("C++17"),
    submission("GNU C++20"),
    submission("Python 3"),
    submission("java 11"),
  ];
  assert.deepEqual(buildLanguageStats(submissions), [
    { language: "C++", count: 2, pct: 50 },
    { language: "Java", count: 1, pct: 25 },
    { language: "Python", count: 1, pct: 25 },
  ]);
});

test("buildLanguageStats 超 topN 的合并为「其他」,pct 基于全部计数", () => {
  const submissions = [
    submission("C++17"),
    submission("C++17"),
    submission("C++17"),
    submission("C++17"),
    submission("C++17"),
    submission("Python 3"),
    submission("Python 3"),
    submission("Java 8"),
    submission("Rust"),
    submission("Go"),
    submission("Kotlin"),
    submission("Ruby"),
  ];
  // 12 条:C++ 5 / Python 2 / Go·Java·Kotlin·Ruby 各 1
  const stats = buildLanguageStats(submissions, 4);
  assert.deepEqual(
    stats.map(({ language, count }) => ({ language, count })),
    [
      { language: "C++", count: 5 },
      { language: "Python", count: 2 },
      { language: "Go", count: 1 },
      { language: "Java", count: 1 },
      { language: "其他", count: 3 },
    ],
  );
  // "其他" 的 pct 也按总数 12 计算,且全部 pct 之和接近 100
  const sum = stats.reduce((acc, { pct }) => acc + pct, 0);
  assert.ok(Math.abs(sum - 100) < 0.1);
  assert.equal(stats[stats.length - 1].pct, 25);
});

test("buildLanguageStats 全部提交口径,不按 verdict 过滤", () => {
  const submissions = [
    submission("C++17", { verdict: "accepted" }),
    submission("Python 3", { verdict: "wrong_answer" }),
  ];
  const stats = buildLanguageStats(submissions);
  assert.equal(stats.length, 2);
  assert.deepEqual(
    stats.map((s) => s.language),
    ["C++", "Python"],
  );
});
