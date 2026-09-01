import { useMemo, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

import type { PlatformId } from "@/domain";
import type { HeatmapProblem } from "@/features/submissions/submissionStats";
import { openExternal } from "@/features/contests/openContest";
import { PLATFORM_UI } from "@/components/ui/PlatformBadge";
import { addIsoDateDays, formatShanghaiDate } from "@/lib/date-time";

interface HeatmapProps {
  submissions: Record<string, HeatmapProblem[]>;
}

/* 色阶跟随主题 accent 派生;color-mix 到透明底上即各主题下的"浅→深"梯度 */
const COLORS = [
  "var(--heat-level-0)",
  "color-mix(in srgb, var(--accent) 22%, transparent)",
  "color-mix(in srgb, var(--accent) 45%, transparent)",
  "color-mix(in srgb, var(--accent) 70%, transparent)",
  "var(--accent)",
];

function getColor(count: number): string {
  if (count === 0) return COLORS[0];
  if (count <= 2) return COLORS[1];
  if (count <= 4) return COLORS[2];
  if (count <= 8) return COLORS[3];
  return COLORS[4];
}

const DAY_LABELS = ["", "一", "", "三", "", "五", ""];
const WEEK_DAYS_FULL = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const MONTHS = [
  "1月",
  "2月",
  "3月",
  "4月",
  "5月",
  "6月",
  "7月",
  "8月",
  "9月",
  "10月",
  "11月",
  "12月",
];
const PLATFORM_ORDER: PlatformId[] = ["codeforces", "atcoder", "nowcoder"];
const GAP = 2;
const DAY_COL_W = 24; // day label column width
const TOOLTIP_MAX_W = 420; // tooltip 宽度自适应内容,超过此宽度题名截断

/* ---- helpers ---- */

/** 判断某年是否为闰年 */
function isLeapYear(y: number) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** 从 submissions 键中提取所有年份 */
function getAvailableYears(
  data: Record<string, HeatmapProblem[]>,
  currentYear: number,
): number[] {
  const years = new Set<number>();
  for (const k of Object.keys(data)) {
    const y = parseInt(k.slice(0, 4), 10);
    if (!isNaN(y)) years.add(y);
  }
  years.add(currentYear);
  return Array.from(years).sort((a, b) => b - a);
}

/* ---- component ---- */

export function Heatmap({ submissions }: HeatmapProps) {
  const currentYear = new Date().getFullYear();
  const availableYears = useMemo(
    () => getAvailableYears(submissions, currentYear),
    [submissions, currentYear],
  );
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [yearOpen, setYearOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState(13);

  /* ---- date range ---- */
  const { start, end } = useMemo(() => {
    if (selectedYear) {
      return {
        start: `${selectedYear}-01-01`,
        end: `${selectedYear}-12-31`,
      };
    }
    // rolling 365/366 days
    const now = new Date();
    const end = formatShanghaiDate(now);
    const currentYear = Number(end.slice(0, 4));
    const daysBack = isLeapYear(currentYear) ? 366 : 365;
    return {
      start: addIsoDateDays(end, -daysBack + 1),
      end,
    };
  }, [selectedYear]);

  /* ---- build grid ---- */
  const { weeks, months, totalCount, totalProblems, maxStreak, bestDay } =
    useMemo(() => {
      const s = new Date(start + "T00:00:00");
      const e = new Date(end + "T00:00:00");

      // align to Sunday
      const iter = new Date(s);
      while (iter.getDay() !== 0) iter.setDate(iter.getDate() - 1);

      const w: { date: string; count: number; problems: HeatmapProblem[] }[][] =
        [];
      let cw: { date: string; count: number; problems: HeatmapProblem[] }[] =
        [];
      const mPos: { label: string; col: number }[] = [];
      let lastMonth = -1;
      let ci = 0;

      while (iter <= e) {
        const d = `${iter.getFullYear()}-${String(iter.getMonth() + 1).padStart(2, "0")}-${String(iter.getDate()).padStart(2, "0")}`;
        const probs = submissions[d] || [];
        const cnt = probs.length;
        const month = iter.getMonth();
        if (month !== lastMonth) {
          mPos.push({ label: MONTHS[month], col: ci });
          lastMonth = month;
        }
        cw.push({ date: d, count: cnt, problems: probs });
        if (iter.getDay() === 6) {
          w.push(cw);
          cw = [];
          ci++;
        }
        iter.setDate(iter.getDate() + 1);
      }
      if (cw.length > 0) w.push(cw);

      let tc = 0,
        tp = 0,
        streak = 0,
        ms = 0,
        bd = 0;
      for (const wk of w)
        for (const cell of wk) {
          if (cell.count > 0) {
            tc++;
            tp += cell.count;
            streak++;
            if (streak > ms) ms = streak;
            if (cell.count > bd) bd = cell.count;
          } else {
            streak = 0;
          }
        }
      return {
        weeks: w,
        months: mPos,
        totalCount: tc,
        totalProblems: tp,
        maxStreak: ms,
        bestDay: bd,
      };
    }, [submissions, start, end]);

  /* ---- responsive cell size ---- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width ?? 0;
      const available = w - DAY_COL_W - 8 - (weeks.length - 1) * GAP;
      const size = Math.max(
        8,
        Math.min(16, Math.floor(available / Math.max(weeks.length, 1))),
      );
      setCellSize(size);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeks.length]);

  /* ---- tooltip ----
   * tooltip 弹在整个热力图下方(空间不够时上方),不遮挡任何格子,
   * 格子间扫动永不被拦截。safe-triangle 只保护「离开格子去点 tooltip」
   * 的移动路径:朝 tooltip 方向移动时扫过的格子延迟切换,其余立即。
   */
  const SWITCH_DELAY = 300;
  const [hovered, setHovered] = useState<{
    date: string;
    problems: HeatmapProblem[];
    /* 高度/宽度自适应,按可用空间单边锚定 */
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  } | null>(null);
  const hoveredRef = useRef<typeof hovered>(null);
  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveringTooltip = useRef(false);
  const tooltipEl = useRef<HTMLDivElement | null>(null);
  const lastMouse = useRef<{ x: number; y: number } | null>(null);
  const clearHide = () => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };
  const clearSwitch = () => {
    if (switchTimer.current) {
      clearTimeout(switchTimer.current);
      switchTimer.current = null;
    }
  };
  const closeTooltip = () => {
    if (!hoveringTooltip.current) setHovered(null);
  };

  /** 鼠标是否在「上次位置 → tooltip 近侧两角」的三角形内(= 正朝 tooltip 移动) */
  const movingTowardTooltip = (mx: number, my: number): boolean => {
    const prev = lastMouse.current;
    const rect = tooltipEl.current?.getBoundingClientRect();
    if (!prev || !rect) return false;
    // tooltip 在格子区下方/上方,取近侧横边两角;左右各放 8px 余量
    const nearY = prev.y < rect.top ? rect.top : rect.bottom;
    const ax = prev.x,
      ay = prev.y;
    const bx = rect.left - 8,
      by = nearY;
    const cx = rect.right + 8,
      cy = nearY;
    const sign = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      x3: number,
      y3: number,
    ) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    const d1 = sign(mx, my, ax, ay, bx, by);
    const d2 = sign(mx, my, bx, by, cx, cy);
    const d3 = sign(mx, my, cx, cy, ax, ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  };

  const handleMouseEnter = (
    e: React.MouseEvent,
    date: string,
    problems: HeatmapProblem[],
  ) => {
    if (problems.length === 0) return;
    clearHide();
    clearSwitch();
    const rect = e.currentTarget.getBoundingClientRect();
    // 弹在鼠标斜下方:垂直偏移让开当前行(水平扫不挡),
    // 水平锚在格子右缘让开当前列(竖直扫不挡)
    const OFFSET_Y = 18;
    const preferBelow = window.innerHeight - rect.bottom >= 260;
    const vAnchor = preferBelow
      ? { top: rect.bottom + OFFSET_Y }
      : { bottom: window.innerHeight - rect.top + OFFSET_Y };
    // 右侧放不下 TOOLTIP_MAX_W 时改左侧,锚格子左缘向左伸
    const hAnchor =
      window.innerWidth - rect.right - 8 >= TOOLTIP_MAX_W
        ? { left: rect.right + 4 }
        : { right: window.innerWidth - rect.left + 4 };
    const next = { date, problems, ...vAnchor, ...hAnchor };

    const cur = hoveredRef.current;
    if (
      !cur ||
      cur.date === date ||
      !movingTowardTooltip(e.clientX, e.clientY)
    ) {
      // 没有 tooltip / 同一格子 / 鼠标并非朝 tooltip 移动 → 立即切换,保持流畅
      setHovered(next);
    } else {
      // 正朝 tooltip 移动途中扫过别的格子 → 停留够久才切换(护住点击路径)
      switchTimer.current = setTimeout(() => {
        setHovered(next);
      }, SWITCH_DELAY);
    }
    lastMouse.current = { x: e.clientX, y: e.clientY };
  };

  /* ---- year dropdown: close on selection and on outside click ---- */
  const handleYearSelect = (y: number | null) => {
    setSelectedYear(y);
    setYearOpen(false);
  };

  useEffect(() => {
    if (!yearOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setYearOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [yearOpen]);

  const label = selectedYear ? `${selectedYear}` : "过去一年";

  return (
    <div className="select-none">
      {/* ---- header row: stats + year selector ---- */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-baseline gap-3 text-xs text-secondary">
          <span>
            <span className="text-sm font-semibold text-accent-text">
              {totalProblems}
            </span>{" "}
            题
          </span>
          <span>
            <span className="text-sm font-semibold text-primary">
              {totalCount}
            </span>{" "}
            活跃天
          </span>
          {maxStreak > 1 && (
            <span>
              最长连续{" "}
              <span className="text-sm font-semibold text-primary">
                {maxStreak}
              </span>{" "}
              天
            </span>
          )}
          {bestDay > 0 && (
            <span className="hidden sm:inline">
              单日最多{" "}
              <span className="text-sm font-semibold text-primary">
                {bestDay}
              </span>{" "}
              题
            </span>
          )}
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setYearOpen((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-1 text-xs text-secondary transition-colors hover:text-primary"
          >
            {label}
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              className={`transition-transform ${yearOpen ? "rotate-180" : ""}`}
            >
              <path
                d="M2 3.5L5 6.5L8 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {yearOpen && (
            <div className="absolute top-full right-0 z-30 mt-1 min-w-[110px] rounded-md border border-border bg-surface py-1 shadow-md">
              <button
                type="button"
                onClick={() => handleYearSelect(null)}
                className={`w-full px-3 py-1.5 text-left text-xs transition-colors ${!selectedYear ? "bg-accent-soft font-medium text-accent-text" : "text-secondary hover:text-primary"}`}
              >
                过去一年
              </button>
              {availableYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => handleYearSelect(y)}
                  className={`w-full px-3 py-1.5 text-left text-xs transition-colors ${selectedYear === y ? "bg-accent-soft font-medium text-accent-text" : "text-secondary hover:text-primary"}`}
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ---- grid area ---- */}
      <div
        className="rounded-lg p-3"
        ref={containerRef}
        style={{ background: "var(--heatmap-bg)" }}
      >
        <div className="flex justify-center">
          <div className="flex flex-col">
            {/* month labels: GitHub 式,每个标签绝对定位到所属周的列 */}
            <div
              className="relative mb-1 h-4"
              style={{
                marginLeft: DAY_COL_W + 8,
                width: weeks.length * (cellSize + GAP) - GAP,
              }}
            >
              {months
                // 开头不足 3 周的残月标签会和下一个月挤在一起,直接不显示
                .filter(
                  (m, i) =>
                    i === months.length - 1 || months[i + 1].col - m.col >= 3,
                )
                .map((m) => (
                  <span
                    key={`${m.label}-${m.col}`}
                    className="absolute text-[10px] whitespace-nowrap text-tertiary"
                    style={{ left: m.col * (cellSize + GAP) }}
                  >
                    {m.label}
                  </span>
                ))}
            </div>

            <div className="flex">
              {/* day labels */}
              <div
                className="mr-2 flex flex-col pt-[1px]"
                style={{ gap: GAP, width: DAY_COL_W + "px" }}
              >
                {DAY_LABELS.map((day, i) => (
                  <div
                    key={i}
                    style={{
                      width: DAY_COL_W + "px",
                      height: cellSize + "px",
                      lineHeight: cellSize + "px",
                    }}
                    className="pr-1 text-right text-[10px] text-tertiary"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* cells */}
              <div className="flex" style={{ gap: GAP }}>
                {weeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col" style={{ gap: GAP }}>
                    {week.map((cell) => (
                      <div
                        key={cell.date}
                        className={`heatmap-cell rounded-[3px] transition-colors ${cell.count > 0 ? "heatmap-cell-active cursor-pointer" : ""}`}
                        style={{
                          width: cellSize + "px",
                          height: cellSize + "px",
                          background: getColor(cell.count),
                        }}
                        onMouseEnter={(e) =>
                          handleMouseEnter(e, cell.date, cell.problems)
                        }
                        onMouseLeave={() => {
                          clearSwitch();
                          hideTimer.current = setTimeout(closeTooltip, 200);
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* legend */}
        <div className="mt-2 flex items-center justify-end gap-1">
          <span className="mr-1 text-[10px] text-tertiary">少</span>
          {COLORS.map((c, i) => (
            <div
              key={i}
              className="rounded-[3px]"
              style={{
                width: cellSize + "px",
                height: cellSize + "px",
                background: c,
              }}
            />
          ))}
          <span className="ml-1 text-[10px] text-tertiary">多</span>
        </div>
      </div>

      {/* ---- tooltip portal ---- */}
      {hovered &&
        createPortal(
          <div
            ref={tooltipEl}
            className="fixed z-50"
            style={{
              left: hovered.left,
              right: hovered.right,
              top: hovered.top,
              bottom: hovered.bottom,
            }}
            onMouseEnter={() => {
              hoveringTooltip.current = true;
              clearHide();
              clearSwitch();
            }}
            onMouseLeave={() => {
              hoveringTooltip.current = false;
              setHovered(null);
            }}
          >
            {/* 宽度自适应内容;超长题名单行截断(hover 原生 title 看全名) */}
            <div
              className="pointer-events-auto w-max min-w-44 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-md"
              style={{ maxWidth: TOOLTIP_MAX_W }}
            >
              <div className="mb-1 text-secondary">
                {(() => {
                  const d = new Date(hovered.date + "T00:00:00");
                  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${WEEK_DAYS_FULL[d.getDay()]}`;
                })()}
              </div>
              <div className="mb-1 font-semibold text-primary">
                {hovered.problems.length} 题
              </div>
              {hovered.problems.length > 0 && (
                <div className="max-h-44 space-y-1.5 overflow-y-auto">
                  {PLATFORM_ORDER.map((platform) => {
                    const probs = hovered.problems.filter(
                      (p) => p.platform === platform,
                    );
                    if (probs.length === 0) return null;
                    const ui = PLATFORM_UI[platform];
                    return (
                      <div key={platform}>
                        <div className="flex items-center gap-1.5 text-xs text-secondary">
                          <span
                            className={`inline-block h-2 w-2 shrink-0 rounded-full ${ui.dot}`}
                          />
                          {ui.label} · {probs.length} 题
                        </div>
                        <div className="space-y-0.5">
                          {probs.map((p) => {
                            const text = `${p.name}${p.score ? ` (${p.score})` : ""}`;
                            const url = p.url;
                            return url ? (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => openExternal(url)}
                                title={p.name}
                                className="block w-full overflow-hidden font-mono leading-relaxed text-ellipsis whitespace-nowrap text-left text-accent-text hover:underline"
                              >
                                {text}
                              </button>
                            ) : (
                              <span
                                key={p.id}
                                title={p.name}
                                className="block overflow-hidden font-mono leading-relaxed text-ellipsis whitespace-nowrap text-primary"
                              >
                                {text}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
