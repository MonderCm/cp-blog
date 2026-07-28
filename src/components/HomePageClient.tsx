"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import ContestCalendar from "@/components/ContestCalendar";
import SubmissionLog from "@/components/SubmissionLog";
import SettingsModal from "@/components/SettingsModal";
import InsightCards from "@/components/InsightCards";
import HomeHero from "@/components/HomeHero";
import type { HeatmapProblem } from "@/components/Heatmap";
import type { RatingData, SubmissionDay, PlatformBuckets } from "@/lib/types";
import type { CFContestHistoryEntry } from "@/lib/cf-api";
import type { AtCContestHistoryEntry } from "@/lib/atc-api";
import type { NCContestHistoryEntry } from "@/lib/nc-api";
import type { UserProfile } from "@/lib/profile";

export type { RatingData, ProblemEntry, SubmissionDay } from "@/lib/types";

// recharts 体积较大 + 依赖 ResizeObserver,延迟到客户端
const RatingCard = dynamic(() => import("@/components/RatingCard"), {
  ssr: false,
  loading: () => (
    <div className="card p-5 animate-pulse">
      <div className="h-4 w-20 rounded mb-3" style={{ background: "var(--surface-bg)" }} />
      <div className="h-9 w-32 rounded mb-1" style={{ background: "var(--surface-bg)" }} />
      <div className="h-3 w-24 rounded mb-4" style={{ background: "var(--surface-bg)" }} />
      <div className="h-24 rounded" style={{ background: "var(--surface-bg)" }} />
    </div>
  ),
});

/* ========== 类型 ========== */

export interface Contest {
  name: string;
  date: string;
  time: string;
  duration: string;
  platform: "Codeforces" | "AtCoder" | "牛客网";
  url: string;
}

interface Props {
  profile: UserProfile;
}

/* ========== localStorage 持久化(按 slug 分键,多用户互不污染) ========== */

const STORAGE_VERSION_KEY = "cp-blog-cache-version";
const CACHE_VERSION = "v7"; // v7:提交缓存绑定平台账号,服务端资料为权威源

const k = (slug: string, suffix: string) => `cp-blog:${slug}:${suffix}`;

type Section = "home" | "submissions" | "contests";
/** 页面视图:hero 是进站首屏(只有人物+入口),其余是点击宫格后的数据页 */
type View = "hero" | Section;

function safeGet<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function safeGetString(key: string): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeSetString(key: string, value: string) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}

/** 客户端挂载后调用:版本不匹配清掉所有旧缓存 */
function ensureCacheVersion(): boolean {
  if (typeof window === "undefined") return false;
  const saved = safeGetString(STORAGE_VERSION_KEY);
  if (saved !== CACHE_VERSION) {
    try {
      // v4 及更早是全局键,v5 后按 slug 分键
      const stale = ["cp-blog-rating", "cp-blog-submissions", "cp-blog-submissions-v2", "cp-blog-profile", "cp-blog-active-section"];
      for (const key of stale) localStorage.removeItem(key);
    } catch { /* ignore */ }
    safeSetString(STORAGE_VERSION_KEY, CACHE_VERSION);
    return true;
  }
  return false;
}

function defaultRating(handle: string): RatingData {
  return { handle, rating: 0, rank: "unrated", maxRating: 0, maxRank: "unrated", history: [] };
}

function emptyBuckets(): PlatformBuckets<SubmissionDay[]> {
  return { cf: [], atc: [], nc: [] };
}

function ratingCacheMatchesProfile(
  cached: { cf?: RatingData; atc?: RatingData; nc?: RatingData },
  profile: UserProfile,
): boolean {
  return (cached.cf?.handle ?? "") === profile.cfHandle
    && (cached.atc?.handle ?? "") === profile.atcHandle
    && (cached.nc?.handle ?? "") === profile.ncHandle;
}

interface SubmissionCache {
  handles: { cf: string; atc: string; nc: string };
  buckets: PlatformBuckets<SubmissionDay[]>;
}

function submissionCacheMatchesProfile(cached: SubmissionCache, profile: UserProfile): boolean {
  return cached.handles.cf === profile.cfHandle
    && cached.handles.atc === profile.atcHandle
    && cached.handles.nc === profile.ncHandle;
}

interface ContestHistoryCache {
  handles: { cf: string; atc: string; nc: string };
  cfContestHistory: CFContestHistoryEntry[];
  atcContestHistory: AtCContestHistoryEntry[];
  ncContestHistory: NCContestHistoryEntry[];
}

function contestHistoryCacheMatchesProfile(cached: ContestHistoryCache, profile: UserProfile): boolean {
  return cached.handles.cf === profile.cfHandle
    && cached.handles.atc === profile.atcHandle
    && cached.handles.nc === profile.ncHandle;
}

function buildHeatmap(buckets: PlatformBuckets<SubmissionDay[]>): Record<string, HeatmapProblem[]> {
  const byDate = new Map<string, Map<string, HeatmapProblem>>();
  for (const day of [...buckets.cf, ...buckets.atc, ...buckets.nc]) {
    if (!day.problems.length) continue;
    let bucket = byDate.get(day.date);
    if (!bucket) { bucket = new Map(); byDate.set(day.date, bucket); }
    for (const p of day.problems) {
      if (p.verdict !== "AC" && p.verdict !== "OK") continue;
      if (!bucket.has(p.id)) bucket.set(p.id, { id: p.id, name: p.name, url: p.url, score: p.score });
    }
  }
  const result: Record<string, HeatmapProblem[]> = {};
  for (const [date, m] of byDate) result[date] = Array.from(m.values());
  return result;
}

/* ========== API ========== */

interface UserApiResponse {
  cf: RatingData;
  atc: RatingData;
  nc: RatingData;
  cached: boolean;
  refreshing?: boolean;
}

interface SubmissionsApiResponse extends PlatformBuckets<SubmissionDay[]> {
  cached?: boolean;
  refreshing?: boolean;
}

interface ContestHistoryApiResponse {
  cfContestHistory: CFContestHistoryEntry[];
  atcContestHistory: AtCContestHistoryEntry[];
  ncContestHistory: NCContestHistoryEntry[];
}

async function fetchUserData(
  slug: string,
  handles: { cf: string; atc: string; nc: string },
  force = false,
): Promise<UserApiResponse> {
  const params = new URLSearchParams({
    slug,
    cfHandle: handles.cf,
    atcHandle: handles.atc,
    ncHandle: handles.nc,
  });
  if (force) params.set("refresh", "1");
  const url = `/api/user?${params.toString()}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error("获取用户数据失败");
  return resp.json();
}

async function fetchSubmissions(
  slug: string,
  handles: { cf: string; atc: string; nc: string },
  force = false,
): Promise<SubmissionsApiResponse> {
  const params = new URLSearchParams({
    slug,
    cfHandle: handles.cf,
    atcHandle: handles.atc,
    ncHandle: handles.nc,
  });
  if (force) params.set("refresh", "1");
  const url = `/api/submissions?${params.toString()}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!resp.ok) throw new Error("获取提交记录失败");
  return resp.json();
}

async function fetchContestHistory(
  slug: string,
  handles: { cf: string; atc: string; nc: string },
): Promise<ContestHistoryApiResponse> {
  const params = new URLSearchParams({
    slug,
    cfHandle: handles.cf,
    atcHandle: handles.atc,
    ncHandle: handles.nc,
  });
  const resp = await fetch(`/api/user/contest-history?${params.toString()}`, {
    signal: AbortSignal.timeout(12_000),
  });
  if (!resp.ok) throw new Error("获取比赛历史失败");
  return resp.json();
}

async function fetchContests(): Promise<PlatformBuckets<Contest[]>> {
  const resp = await fetch("/api/contests", { signal: AbortSignal.timeout(30_000) });
  if (!resp.ok) throw new Error("比赛数据暂时无法加载");
  return resp.json();
}

/* ========== 组件 ========== */

function BackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m12.5 5-5 5 5 5" />
    </svg>
  );
}

export default function HomePageClient({ profile: initialProfile }: Props) {
  const slug = initialProfile.slug;

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [canEdit, setCanEdit] = useState(false);

  const [cfRating, setCFRating] = useState<RatingData>(defaultRating(initialProfile.cfHandle));
  const [atcRating, setAtcRating] = useState<RatingData>(defaultRating(initialProfile.atcHandle));
  const [ncRating, setNCRating] = useState<RatingData>(defaultRating(initialProfile.ncHandle));

  const [subs, setSubs] = useState<PlatformBuckets<SubmissionDay[]>>(emptyBuckets());
  const [contests, setContests] = useState<PlatformBuckets<Contest[]>>({ cf: [], atc: [], nc: [] });
  const [heatmapData, setHeatmapData] = useState<Record<string, HeatmapProblem[]>>({});
  const [cfContestHistory, setCFContestHistory] = useState<CFContestHistoryEntry[]>([]);
  const [atcContestHistory, setAtCContestHistory] = useState<AtCContestHistoryEntry[]>([]);
  const [ncContestHistory, setNCContestHistory] = useState<NCContestHistoryEntry[]>([]);
  const [ratingLoading, setRatingLoading] = useState(false);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsRefreshing, setSubmissionsRefreshing] = useState(false);
  const [contestsLoading, setContestsLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [view, setView] = useState<View>("hero");

  const mountedRef = useRef(false);
  const profileRef = useRef(profile);
  const loadedViewsRef = useRef(new Set<View>());
  const requestGenerationRef = useRef(0);

  const fetching = ratingLoading || submissionsLoading || contestsLoading;
  const heatmapLoading = submissionsLoading || submissionsRefreshing;

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const refreshAll = useCallback(async (opts: { force?: boolean; targetView: Section }) => {
    const force = opts?.force ?? false;
    const targetView = opts.targetView;
    const generation = ++requestGenerationRef.current;
    const isCurrent = () => generation === requestGenerationRef.current;
    setRatingLoading(false);
    setSubmissionsLoading(false);
    setSubmissionsRefreshing(false);
    setContestsLoading(false);
    setFetchError("");
    const errors: string[] = [];
    const notices: string[] = [];
    const tasks: Promise<void>[] = [];

    const applyUserData = (v: UserApiResponse) => {
      if (!isCurrent()) return;
      const currentProfile = profileRef.current;
      const nextCF = { ...v.cf, handle: v.cf.handle || currentProfile.cfHandle };
      const nextAtC = { ...v.atc, handle: v.atc.handle || currentProfile.atcHandle };
      const nextNC = { ...v.nc, handle: v.nc.handle || currentProfile.ncHandle };
      setCFRating(nextCF); setAtcRating(nextAtC); setNCRating(nextNC);
      safeSet(k(slug, "rating"), { cf: nextCF, atc: nextAtC, nc: nextNC });
    };

    const applySubmissions = (data: SubmissionsApiResponse) => {
      if (!isCurrent()) return;
      const buckets: PlatformBuckets<SubmissionDay[]> = { cf: data.cf, atc: data.atc, nc: data.nc };
      const hasAny = buckets.cf.length || buckets.atc.length || buckets.nc.length;
      if (hasAny) {
        setSubs(buckets);
        const currentProfile = profileRef.current;
        safeSet(k(slug, "subs"), {
          handles: { cf: currentProfile.cfHandle, atc: currentProfile.atcHandle, nc: currentProfile.ncHandle },
          buckets,
        } satisfies SubmissionCache);
        setHeatmapData(buildHeatmap(buckets));
      } else if (!data.refreshing) {
        notices.push("暂无提交记录,设置三平台账号或等待后台抓取");
      }
    };

    const pollUserRefresh = async () => {
      for (let attempt = 0; attempt < 12 && isCurrent(); attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (!isCurrent()) return;
        try {
          const currentProfile = profileRef.current;
          const data = await fetchUserData(slug, {
            cf: currentProfile.cfHandle,
            atc: currentProfile.atcHandle,
            nc: currentProfile.ncHandle,
          });
          applyUserData(data);
          if (!data.refreshing) return;
        } catch {
          return;
        }
      }
    };

    const pollSubmissionsRefresh = async () => {
      if (isCurrent()) setSubmissionsRefreshing(true);
      try {
        for (let attempt = 0; attempt < 15 && isCurrent(); attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          if (!isCurrent()) return;
          try {
            const currentProfile = profileRef.current;
            const data = await fetchSubmissions(slug, {
              cf: currentProfile.cfHandle,
              atc: currentProfile.atcHandle,
              nc: currentProfile.ncHandle,
            });
            applySubmissions(data);
            if (!data.refreshing) return;
          } catch {
            return;
          }
        }
      } finally {
        if (isCurrent()) setSubmissionsRefreshing(false);
      }
    };

    if (targetView === "home") {
      setRatingLoading(true);
      tasks.push(
        fetchUserData(slug, {
          cf: profileRef.current.cfHandle,
          atc: profileRef.current.atcHandle,
          nc: profileRef.current.ncHandle,
        }, force)
          .then((data) => {
            applyUserData(data);
            if (data.refreshing) void pollUserRefresh();
          })
          .catch((error) => { errors.push(`用户数据(${String(error)})`); })
          .finally(() => { if (isCurrent()) setRatingLoading(false); }),
      );

      tasks.push(
        fetchContestHistory(slug, {
          cf: profileRef.current.cfHandle,
          atc: profileRef.current.atcHandle,
          nc: profileRef.current.ncHandle,
        })
          .then((data) => {
            if (!isCurrent()) return;
            setCFContestHistory(data.cfContestHistory);
            setAtCContestHistory(data.atcContestHistory);
            setNCContestHistory(data.ncContestHistory);
            const currentProfile = profileRef.current;
            safeSet(k(slug, "contest-history"), {
              handles: {
                cf: currentProfile.cfHandle,
                atc: currentProfile.atcHandle,
                nc: currentProfile.ncHandle,
              },
              ...data,
            } satisfies ContestHistoryCache);
          })
          .catch((error) => { errors.push(`比赛历史(${String(error)})`); }),
      );
    }

    if (targetView === "home" || targetView === "submissions") {
      setSubmissionsLoading(true);
      tasks.push(
        fetchSubmissions(slug, {
          cf: profileRef.current.cfHandle,
          atc: profileRef.current.atcHandle,
          nc: profileRef.current.ncHandle,
        }, force)
          .then((data) => {
            applySubmissions(data);
            if (data.refreshing) void pollSubmissionsRefresh();
          })
          .catch((error) => { errors.push(`提交记录(${String(error)})`); })
          .finally(() => { if (isCurrent()) setSubmissionsLoading(false); }),
      );
    }

    if (targetView === "contests") {
      setContestsLoading(true);
      tasks.push(
        fetchContests()
          .then((data) => { if (isCurrent()) setContests(data); })
          .catch((error) => { errors.push(`比赛(${String(error)})`); })
          .finally(() => { if (isCurrent()) setContestsLoading(false); }),
      );
    }

    await Promise.all(tasks);
    if (!isCurrent()) return;

    if (errors.length > 0) {
      setFetchError(`${errors.join("；")}失败，请重试`);
      return false;
    }
    if (notices.length > 0) {
      setFetchError(notices.join("；"));
    }
    return true;
  }, [slug]);

  // 挂载:版本检查 → 读 localStorage。数据页在真正进入对应视图后再拉取。
  // 这里 setState-in-effect 是有意的一次性 hydration,
  // 等同于 useSyncExternalStore 的浏览器侧 lazy read,功能正确
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;

    const cleared = ensureCacheVersion();
    fetch("/api/profile/ownership", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : { canEdit: false })
      .then((data: { canEdit?: boolean; slug?: string }) => setCanEdit(data.canEdit === true && data.slug === slug))
      .catch(() => setCanEdit(false));

    if (!cleared) {
      const effectiveProfile = initialProfile;
      const savedRating = safeGet<{ cf?: RatingData; atc?: RatingData; nc?: RatingData }>(k(slug, "rating"));
      if (savedRating && ratingCacheMatchesProfile(savedRating, effectiveProfile)) {
        if (savedRating.cf) setCFRating(savedRating.cf);
        if (savedRating.atc) setAtcRating(savedRating.atc);
        if (savedRating.nc) setNCRating(savedRating.nc);
      }
      const savedSubs = safeGet<SubmissionCache>(k(slug, "subs"));
      if (savedSubs && submissionCacheMatchesProfile(savedSubs, effectiveProfile)) {
        setSubs(savedSubs.buckets);
        setHeatmapData(buildHeatmap(savedSubs.buckets));
      }
      const savedContestHistory = safeGet<ContestHistoryCache>(k(slug, "contest-history"));
      if (savedContestHistory && contestHistoryCacheMatchesProfile(savedContestHistory, effectiveProfile)) {
        setCFContestHistory(savedContestHistory.cfContestHistory);
        setAtCContestHistory(savedContestHistory.atcContestHistory);
        setNCContestHistory(savedContestHistory.ncContestHistory);
      }
    }

    // 刷新/直链进入时从 URL hash 恢复板块,不踢回首屏
    const h = window.location.hash.slice(1);
    if (h === "home" || h === "submissions" || h === "contests") setView(h);

  }, [initialProfile, slug]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (view === "hero" || loadedViewsRef.current.has(view)) return;
    let cancelled = false;
    void refreshAll({ targetView: view }).then((loaded) => {
      if (cancelled || !loaded) return;
      loadedViewsRef.current.add(view);
      if (view === "home") loadedViewsRef.current.add("submissions");
    });
    return () => { cancelled = true; };
  }, [refreshAll, view]);

  /* 视图切换写入浏览器历史 + URL hash:
   * - 后退/侧键回到首屏而不是退出网站
   * - 刷新后从 hash 恢复当前板块,不会被踢回首屏 */
  const isSection = (v: string): v is Section => v === "home" || v === "submissions" || v === "contests";

  const enterSection = useCallback((s: Section) => {
    window.history.pushState({ view: s }, "", `#${s}`);
    setView(s);
  }, []);

  const retryCurrentView = useCallback(() => {
    if (view === "hero") return;
    loadedViewsRef.current.delete(view);
    if (view === "home") loadedViewsRef.current.delete("submissions");
    void refreshAll({ targetView: view });
  }, [refreshAll, view]);

  const backToHero = useCallback(() => {
    // 由 enterSection 压入的历史 → 正常后退;刷新/直链进入(历史是 Next 内部状态)→ 原地切回
    if (window.history.state?.view) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setView("hero");
    }
  }, []);

  useEffect(() => {
    // bfcache/前进后退导致的水合卡死由 layout.tsx 的内联脚本负责刷新兜底
    const onPop = () => {
      const h = window.location.hash.slice(1);
      setView(isSection(h) ? h : "hero");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const handleSave = useCallback(async (data: UserProfile) => {
    const merged = { ...profile, ...data, slug }; // slug 不可改
    let res: Response;
    try {
      res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(merged),
        signal: AbortSignal.timeout(8_000),
      });
    } catch (error) {
      return {
        ok: false,
        error: error instanceof DOMException && error.name === "TimeoutError"
          ? "保存超过 8 秒，数据库当前不可用，请稍后重试"
          : "无法连接服务器，资料未保存",
      };
    }

    const payload = await res.json().catch(() => ({})) as Partial<UserProfile> & { error?: string };
    if (!res.ok) return { ok: false, error: payload.error || "保存资料失败,请重试" };

    const saved = { ...merged, ...payload, slug };
    profileRef.current = saved;
    setProfile(saved);
    safeSet(k(slug, "profile"), saved);
    setFetchError("");

    const changed =
      data.cfHandle !== profile.cfHandle ||
      data.atcHandle !== profile.atcHandle ||
      data.ncHandle !== profile.ncHandle;

    if (changed) {
      setCFRating(defaultRating(saved.cfHandle));
      setAtcRating(defaultRating(saved.atcHandle));
      setNCRating(defaultRating(saved.ncHandle));
      setCFContestHistory([]);
      setAtCContestHistory([]);
      setNCContestHistory([]);
      const empty = emptyBuckets();
      setSubs(empty);
      setHeatmapData({});
      // 清掉本地缓存，避免下次加载时先渲染旧handle的数据
      try {
        localStorage.removeItem(k(slug, "rating"));
        localStorage.removeItem(k(slug, "subs"));
        localStorage.removeItem(k(slug, "contest-history"));
      } catch { /* ignore */ }
      loadedViewsRef.current.delete("home");
      loadedViewsRef.current.delete("submissions");
      if (view === "home" || view === "submissions") {
        void refreshAll({ targetView: view, force: true });
      }
    }
    return { ok: true };
  }, [profile, slug, refreshAll, view]);

  return (
    <>
      {view === "hero" ? (
        <HomeHero
          name={profile.name}
          avatar={profile.avatar}
          signature={profile.signature}
          cfHandle={profile.cfHandle}
          atcHandle={profile.atcHandle}
          ncHandle={profile.ncHandle}
          onEnterSection={enterSection}
          onOpenSettings={canEdit ? () => setSettingsOpen(true) : undefined}
        />
      ) : (
        <div className="data-shell">
          <div className="data-header">
            <button
              onClick={backToHero}
              className="back-button"
              title="返回工作台"
              aria-label="返回工作台"
            >
              <BackIcon />
            </button>
            <div className="min-w-0">
              <h2 className="data-title">
                {view === "home" && "训练总览"}
                {view === "submissions" && "提交记录"}
                {view === "contests" && "比赛日程"}
              </h2>
              <div className="data-subtitle">
                {view === "home" && "Rating 走势、刷题热力图与训练洞察"}
                {view === "submissions" && "按成员、平台和日期回顾提交"}
                {view === "contests" && "三平台近期赛程与报名状态"}
              </div>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <span className="hidden sm:inline text-[10px] text-muted-foreground font-mono uppercase tracking-[0.08em]">{profile.name}</span>
              {fetching && (
                <span className="inline-block w-3.5 h-3.5 border-2 rounded-full animate-spin" style={{ borderColor: "var(--accent-soft)", borderTopColor: "var(--accent)" }} />
              )}
            </div>
          </div>
          {fetchError && (
            <div className="error-banner flex items-center justify-between gap-3">
              <span>{fetchError}</span>
              <button type="button" onClick={retryCurrentView} className="capsule shrink-0">
                重新加载
              </button>
            </div>
          )}

          {view === "home" && (
            <section className="mb-8">
              <RatingCard cf={cfRating} atc={atcRating} nc={ncRating} cfContestHistory={cfContestHistory} atcContestHistory={atcContestHistory} ncContestHistory={ncContestHistory} heatmapData={heatmapData} loading={heatmapLoading} />
              <InsightCards subs={subs} />
            </section>
          )}

          {view === "submissions" && (
            <SubmissionLog cfSubmissions={subs.cf} atcSubmissions={subs.atc} ncSubmissions={subs.nc} loading={submissionsLoading || submissionsRefreshing} slug={slug} />
          )}

          {view === "contests" && (
            <ContestCalendar
              cfContests={contests.cf}
              atcContests={contests.atc}
              ncContests={contests.nc}
              cfHandle={profile.cfHandle}
              atcHandle={profile.atcHandle}
              ncHandle={profile.ncHandle}
              loading={contestsLoading}
            />
          )}
        </div>
      )}

      <SettingsModal
        isOpen={canEdit && settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        onSave={handleSave}
      />
    </>
  );
}
