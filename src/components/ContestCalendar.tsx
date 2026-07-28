"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ContestRegistrationBridge, { registrationStatusLabel } from "@/components/ContestRegistrationBridge";
import { shanghaiDateTimeToEpoch } from "@/lib/date-time";
import {
  contestRegistrationId,
  type ContestRegistrationStatus,
  type RegistrationCheckResult,
} from "@/lib/contest-registration";

function formatContestDate(date: string, time: string): string {
  const [, month, day] = date.split("-").map(Number);
  const months = ["一月","二月","三月","四月","五月","六月","七月","八月","九月","十月","十一月","十二月"];
  return `${months[month - 1] ?? ""}${day}日 ${time}`;
}

function isActiveOrUpcoming(contest: Contest): boolean {
  const start = shanghaiDateTimeToEpoch(contest.date, contest.time);
  const [hours = 0, minutes = 0] = contest.duration.split(":").map(Number);
  const duration = (hours * 60 + minutes) * 60 * 1000;
  if (!Number.isFinite(start) || !Number.isFinite(duration)) return true;
  return start + Math.max(duration, 0) > Date.now();
}

interface Contest {
  name: string;
  date: string;
  time: string;
  duration: string;
  platform: "Codeforces" | "AtCoder" | "牛客网";
  url: string;
}

interface ContestCalendarProps {
  cfContests: Contest[];
  atcContests: Contest[];
  ncContests: Contest[];
  cfHandle?: string;
  atcHandle?: string;
  ncHandle?: string;
  loading?: boolean;
}

function Countdown({ date, time }: { date: string; time: string }) {
  const [text, setText] = useState("");

  useEffect(() => {
    function update() {
      const diff = shanghaiDateTimeToEpoch(date, time) - Date.now();
      if (diff <= 0) {
        setText("进行中");
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      if (d > 0) setText(`${d}天${h}小时`);
      else if (h > 0) setText(`${h}小时${m}分钟`);
      else setText(`${m}分钟`);
    }
    update();
    const id = setInterval(update, 60000);
    return () => clearInterval(id);
  }, [date, time]);

  return <span className="text-sm font-mono tabular-nums" style={{ color: "var(--accent-text)" }}>{text}</span>;
}

function RegistrationBadge({ result }: { result?: RegistrationCheckResult }) {
  const status: ContestRegistrationStatus = result?.status ?? "unknown";
  const colors = status === "registered"
    ? { color: "#239879", borderColor: "color-mix(in srgb, #239879 45%, transparent)", background: "color-mix(in srgb, #239879 12%, transparent)" }
    : status === "unregistered"
      ? { color: "var(--foreground)", borderColor: "var(--surface-border)", background: "var(--surface-bg)" }
      : { color: "var(--muted-foreground)", borderColor: "var(--surface-border)", background: "transparent" };
  const title = result?.reason || (result ? `上次确认：${new Date(result.checkedAt).toLocaleString("zh-CN")}` : "需要浏览器扩展读取平台登录态后确认");
  return (
    <span className="capsule col-start-2 sm:col-start-auto justify-self-start sm:justify-self-auto cursor-default" style={colors} title={title}>
      {registrationStatusLabel(status)}
    </span>
  );
}

function ContestCard({ contest, result }: { contest: Contest; result?: RegistrationCheckResult }) {
  const platformColor = contest.platform === "Codeforces" ? "#818cf8" : contest.platform === "AtCoder" ? "#34d399" : "#f59e0b";
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 p-3 rounded-md transition-colors group surface">
      <div className="w-2 h-2 rounded-full shrink-0" style={{ background: platformColor }} />
      <div className="flex-1 min-w-0">
        <a href={contest.url} target="_blank" rel="noopener noreferrer" className="block text-sm font-medium truncate hover:text-[var(--accent-text)] transition-colors" title={contest.name}>
          {contest.name}
        </a>
        <div className="text-xs text-muted-foreground mt-1">{formatContestDate(contest.date, contest.time)} · {contest.duration}</div>
      </div>
      <div className="col-start-2 sm:col-start-auto shrink-0"><Countdown date={contest.date} time={contest.time} /></div>
      <RegistrationBadge result={result} />
    </div>
  );
}

function ContestSection({ title, color, contests, statuses }: { title: string; color: string; contests: Contest[]; statuses: Record<string, RegistrationCheckResult> }) {
  const sorted = [...contests].sort((a, b) => {
    const aStatus = statuses[contestRegistrationId(a.platform, a.url)]?.status;
    const bStatus = statuses[contestRegistrationId(b.platform, b.url)]?.status;
    return Number(bStatus === "registered") - Number(aStatus === "registered");
  });
  if (contests.length === 0) {
    return (
      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
        <h3 className="text-sm font-semibold" style={{ color }}>{title}</h3>
        <span className="text-xs text-muted-foreground">暂无比赛</span>
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
        <h3 className="text-sm font-semibold" style={{ color }}>{title}</h3>
        <span className="text-xs text-muted-foreground">{contests.length} 场</span>
      </div>
      <div className="space-y-1">
        {sorted.map((contest) => {
          const id = contestRegistrationId(contest.platform, contest.url);
          return <ContestCard key={id} contest={contest} result={statuses[id]} />;
        })}
      </div>
    </div>
  );
}

export default function ContestCalendar({ cfContests, atcContests, ncContests, cfHandle = "", atcHandle = "", ncHandle = "", loading = false }: ContestCalendarProps) {
  const [statuses, setStatuses] = useState<Record<string, RegistrationCheckResult>>({});
  const upcomingCF = cfContests.filter(isActiveOrUpcoming);
  const upcomingAtC = atcContests.filter(isActiveOrUpcoming);
  const upcomingNC = ncContests.filter(isActiveOrUpcoming);
  const allUpcoming = useMemo(() => [...upcomingCF, ...upcomingAtC, ...upcomingNC], [upcomingCF, upcomingAtC, upcomingNC]);
  const bridgeContests = useMemo(() => allUpcoming.map((contest) => ({
    name: contest.name,
    platform: contest.platform,
    url: contest.url,
    account: contest.platform === "Codeforces" ? cfHandle : contest.platform === "AtCoder" ? atcHandle : ncHandle,
  })), [allUpcoming, atcHandle, cfHandle, ncHandle]);
  const handleStatuses = useCallback((next: Record<string, RegistrationCheckResult>) => setStatuses(next), []);
  const total = allUpcoming.length;

  if (loading && total === 0) {
    return <div className="card p-8 text-center text-muted-foreground"><span className="inline-flex items-center gap-2"><span className="inline-block w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "var(--accent-soft)", borderTopColor: "var(--accent)" }} />正在加载近期比赛</span></div>;
  }
  if (total === 0) return <div className="card p-8 text-center text-muted-foreground">暂无即将举办的比赛</div>;

  return (
    <div className="card p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold">即将举办的比赛</h2>
          <p className="text-[11px] text-muted-foreground mt-1">状态由浏览器扩展读取对应平台登录页确认，失败时不会误判为未报名。</p>
        </div>
        <ContestRegistrationBridge contests={bridgeContests} onStatusChange={handleStatuses} />
      </div>
      <div className="space-y-6">
        <ContestSection title="Codeforces" color="#6272d9" contests={upcomingCF} statuses={statuses} />
        <ContestSection title="AtCoder" color="#239879" contests={upcomingAtC} statuses={statuses} />
        <ContestSection title="牛客网" color="#c57b24" contests={upcomingNC} statuses={statuses} />
      </div>
    </div>
  );
}
