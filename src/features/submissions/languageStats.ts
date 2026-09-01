import type { Submission } from "../../domain";

export interface LanguageStat {
  language: string;
  count: number;
  pct: number;
}

/** 标准单词名 → 展示名（整串或首个空格前缀匹配,大小写不敏感）。 */
const STANDARD_LANGUAGES: Record<string, string> = {
  c: "C",
  "c#": "C#",
  go: "Go",
  golang: "Go",
  javascript: "JavaScript",
  kotlin: "Kotlin",
  ruby: "Ruby",
  rust: "Rust",
  swift: "Swift",
  typescript: "TypeScript",
};

/**
 * 归一化主流 OJ 语言名：C++/Python/Java 各自的版本与编译器变体折叠为
 * 家族名,其余主流语言取标准写法,无法识别的 trim 后原样返回（保留大小写）。
 */
export function normalizeLanguage(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  const lower = value.toLowerCase();

  // C++ 家族：c++ / g++ 任意位置,clang / gcc 开头。"C (GCC …)" 以 "c " 开头,
  // 不在此命中,由下方 C 规则处理。
  if (
    lower.includes("c++") ||
    lower.includes("g++") ||
    lower.startsWith("clang") ||
    lower.startsWith("gcc")
  ) {
    return "C++";
  }
  // C：单独的 c / c11 / c99 / "c (gcc …)"
  if (/^c(\s|\d|\(|$)/.test(lower)) return "C";
  // Python / PyPy 家族
  if (/^(python|pypy)/.test(lower)) return "Python";
  // 标准单词名（如 "Go 1.21"、"Kotlin 1.9"）
  const standard =
    STANDARD_LANGUAGES[lower] ?? STANDARD_LANGUAGES[lower.split(/\s/)[0]];
  if (standard) return standard;
  // Java（须在 JavaScript 之后）
  if (lower.startsWith("java")) return "Java";
  return value;
}

/**
 * 全部提交口径（不做 verdict 过滤）的语言分布：归一化后按次数降序取
 * topN,剩余合并为「其他」（存在时）;pct 基于全部计数,保留 1 位小数。
 * 语言名为空的提交跳过;无有效提交返回空数组。
 */
export function buildLanguageStats(
  submissions: Submission[],
  topN = 5,
): LanguageStat[] {
  const counts = new Map<string, number>();
  for (const submission of submissions) {
    const language = normalizeLanguage(submission.language);
    if (!language) continue;
    counts.set(language, (counts.get(language) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  if (total === 0) return [];

  const sorted = [...counts.entries()]
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));

  const stats: LanguageStat[] = sorted
    .slice(0, Math.max(0, topN))
    .map((stat) => ({
      ...stat,
      pct: Math.round((stat.count / total) * 1000) / 10,
    }));
  const rest = sorted.slice(Math.max(0, topN));
  if (rest.length > 0) {
    const count = rest.reduce((sum, stat) => sum + stat.count, 0);
    stats.push({
      language: "其他",
      count,
      pct: Math.round((count / total) * 1000) / 10,
    });
  }
  return stats;
}
