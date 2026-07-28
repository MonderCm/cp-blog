/**
 * AtCoder API 封装
 */

import { formatShanghaiDateTime } from "@/lib/date-time";
import { BoundedCache } from "@/lib/bounded-cache";
import { getAtCRank } from "@/lib/atc-rank";

const ATC_BASE = "https://atcoder.jp";
const UA = "Mozilla/5.0 CP-Blog/1.0";

interface AtCHistoryEntry {
  ContestName?: string;
  ContestNameEn?: string;
  ContestScreenName?: string;
  EndTime: string;
  IsRated?: boolean;
  NewRating?: number;
}

const RATING_HISTORY_CACHE_TTL = 60 * 60 * 1000;
const ratingHistoryCache = new BoundedCache<string, AtCHistoryEntry[]>(500, RATING_HISTORY_CACHE_TTL);
const ratingHistoryRequests = new Map<string, Promise<AtCHistoryEntry[]>>();

export interface AtCRatingResult {
  handle: string;
  rating: number;
  rank: string;
  maxRating: number;
  maxRank: string;
  history: { date: string; rating: number }[];
}

export interface AtCContestHistoryEntry {
  date: string;
  contestName: string;
  contestUrl: string;
  rank: number;
  oldRating: number;
  newRating: number;
}

async function fetchAtCHistory(handle: string): Promise<AtCHistoryEntry[]> {
  if (!handle) return [];
  const key = handle.toLowerCase();
  const cached = ratingHistoryCache.get(key);
  if (cached) return cached;

  const pending = ratingHistoryRequests.get(key);
  if (pending) return pending;

  const request = (async () => {
    const resp = await fetch(`${ATC_BASE}/users/${encodeURIComponent(handle)}/history/json`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 3600 },
    });
    if (!resp.ok) throw new Error(`AtCoder rating history returned ${resp.status}`);
    const historyRaw = await resp.json();
    if (!Array.isArray(historyRaw)) throw new Error("AtCoder rating history response was invalid");
    const value = historyRaw as AtCHistoryEntry[];
    ratingHistoryCache.set(key, value);
    return value;
  })();
  ratingHistoryRequests.set(key, request);
  try {
    return await request;
  } finally {
    ratingHistoryRequests.delete(key);
  }
}

export async function fetchAtCContestHistory(handle: string): Promise<AtCContestHistoryEntry[]> {
  if (!handle) return [];
  try {
    const historyRaw = await fetchAtCHistory(handle);
    const typed = historyRaw.filter((h) => h.IsRated && typeof h.NewRating === "number");
    if (typed.length === 0) return [];
    return typed.map((h, i) => {
      const contestId = (h.ContestScreenName || "").replace(".contest.atcoder.jp", "");
      return {
        date: h.EndTime.slice(0, 10).replace(/\//g, "-"),
        contestName: h.ContestNameEn || h.ContestName || h.ContestScreenName || "",
        contestUrl: contestId ? `${ATC_BASE}/contests/${contestId}` : "",
        rank: 0,
        oldRating: i > 0 ? (typed[i - 1].NewRating || 0) : 0,
        newRating: h.NewRating || 0,
      };
    });
  } catch {
    return [];
  }
}

function emptyRating(handle: string): AtCRatingResult {
  return { handle, rating: 0, rank: "unrated", maxRating: 0, maxRank: "unrated", history: [] };
}

export async function fetchAtCRating(handle: string): Promise<AtCRatingResult> {
  if (!handle) return emptyRating(handle);
  try {
    const historyRaw = await fetchAtCHistory(handle);
    const typedHistory = historyRaw
      .filter((h) => h.IsRated && typeof h.NewRating === "number");
    if (typedHistory.length === 0) return emptyRating(handle);

    const allRatings = typedHistory.map((h) => h.NewRating!);
    const rating = allRatings[allRatings.length - 1];
    const maxRating = Math.max(...allRatings);

    const monthly: Record<string, number> = {};
    for (const item of typedHistory) {
      const date = item.EndTime.slice(0, 7).replace(/\//g, "-");
      const newRating = item.NewRating || 0;
      if (!monthly[date] || newRating > monthly[date]) monthly[date] = newRating;
    }
    const history = Object.entries(monthly)
      .map(([date, r]) => ({ date, rating: r }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);

    return {
      handle,
      rating,
      rank: getAtCRank(rating),
      maxRating,
      maxRank: getAtCRank(maxRating),
      history,
    };
  } catch {
    return emptyRating(handle);
  }
}

export interface AtCSubmissionRaw {
  id: string;
  problemId: string;
  problemName: string;
  contestId: string;
  problemUrl: string;
  verdict: string;
  language: string;
  score: number;
  submitTime: number;
}

/* kenkoooo AtCoder Problems API —— AtCoder 官方无提交记录接口,这是社区标准数据源 */
const KENKOOOO_BASE = "https://kenkoooo.com/atcoder";

interface KenkooooSubmission {
  id: number;
  epoch_second: number;
  problem_id: string;
  contest_id: string;
  language: string;
  point: number;
  result: string;
}

/** problem_id → 题目名(如 "abc300_a" → "A. N-choice question"),进程内缓存 */
let problemNames: Map<string, string> | null = null;

async function getProblemNames(): Promise<Map<string, string>> {
  if (problemNames) return problemNames;
  try {
    const resp = await fetch(`${KENKOOOO_BASE}/resources/problems.json`, {
      // kenkoooo API 强制要求 gzip,缺这个头会 403
      headers: { "User-Agent": UA, "Accept-Encoding": "gzip" },
      signal: AbortSignal.timeout(15000),
      next: { revalidate: 86400 },
    });
    if (!resp.ok) return new Map();
    const list = (await resp.json()) as { id: string; title: string }[];
    problemNames = new Map(list.map((p) => [p.id, p.title]));
    return problemNames;
  } catch {
    return new Map(); // 失败不缓存,下次重试;题目名回退为 problem_id
  }
}

/**
 * 拉取用户全部提交(kenkoooo v3 API,按 from_second 翻页,每页最多 500 条)
 */
export async function fetchAtCSubmissions(
  handle: string,
  options?: { fromSecond?: number; maxPages?: number },
): Promise<AtCSubmissionRaw[]> {
  if (!handle) return [];
  const namesPromise = getProblemNames();

  const all: KenkooooSubmission[] = [];
  let fromSecond = Math.max(0, Math.floor(options?.fromSecond ?? 0));
  const maxPages = Math.min(Math.max(options?.maxPages ?? 20, 1), 20);
  for (let page = 0; page < maxPages; page++) {
    const resp = await fetch(
      `${KENKOOOO_BASE}/atcoder-api/v3/user/submissions?user=${encodeURIComponent(handle)}&from_second=${fromSecond}`,
      {
        headers: { "User-Agent": UA, "Accept-Encoding": "gzip" },
        signal: AbortSignal.timeout(10000),
        next: { revalidate: 3600 },
      }
    );
    if (!resp.ok) throw new Error(`AtCoder submissions returned ${resp.status}`);
    const batch = (await resp.json()) as KenkooooSubmission[];
    if (!Array.isArray(batch)) throw new Error("AtCoder submissions response was invalid");
    if (batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 500) break;
    fromSecond = batch[batch.length - 1].epoch_second + 1;
  }

  const names = await namesPromise;
  return all.map((s) => ({
    id: `atc-${s.id}`,
    problemId: s.problem_id,
    problemName: names.get(s.problem_id) || s.problem_id,
    contestId: s.contest_id,
    problemUrl: `${ATC_BASE}/contests/${s.contest_id}/tasks/${s.problem_id}`,
    verdict: s.result,
    language: s.language,
    score: Math.round(s.point),
    submitTime: s.epoch_second,
  }));
}

export interface AtCContestEntry {
  name: string;
  date: string;
  time: string;
  duration: string;
  platform: "AtCoder";
  url: string;
}

export async function fetchAtCContests(): Promise<AtCContestEntry[]> {
  try {
    const resp = await fetch(`${ATC_BASE}/contests/`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    });
    if (!resp.ok) return [];
    const html = await resp.text();

    const upcoming: AtCContestEntry[] = [];
    const regex = /<tr[^>]*>[\s\S]*?<time[^>]*>(.*?)<\/time>[\s\S]*?<a href="(\/contests\/[^"]+)">(.*?)<\/a>[\s\S]*?<td[^>]*>(\d+:\d+)<\/td>/g;
    const now = Date.now();
    let match;
    while ((match = regex.exec(html)) !== null) {
      const [, timeStr, href, name, duration] = match;
      const dateObj = new Date(timeStr);
      if (isNaN(dateObj.getTime()) || dateObj.getTime() < now) continue;
      upcoming.push({
        name,
        ...formatShanghaiDateTime(dateObj),
        duration,
        platform: "AtCoder",
        url: `${ATC_BASE}${href}`,
      });
    }
    return upcoming.slice(0, 10);
  } catch {
    return [];
  }
}
