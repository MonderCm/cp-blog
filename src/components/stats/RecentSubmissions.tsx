import { useMemo, useState } from "react";

import type { PlatformId, Submission } from "../../domain";
import { openExternal } from "../../features/contests/openContest";

const PLATFORM_LABELS: Record<PlatformId, string> = {
  codeforces: "Codeforces",
  atcoder: "AtCoder",
  nowcoder: "牛客",
};

const VERDICT_LABELS: Record<string, string> = {
  accepted: "AC",
  wrong_answer: "WA",
  time_limit: "TLE",
  memory_limit: "MLE",
  runtime_error: "RE",
  compile_error: "CE",
  pending: "评测中",
  other: "其他",
};

const MAX_ROWS = 20;

function verdictClass(verdict: Submission["verdict"]): string {
  if (verdict === "accepted") return "text-emerald-400";
  if (verdict === "pending") return "text-amber-400";
  return "text-red-400";
}

function formatSubmittedAt(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString();
}

/**
 * The latest locally merged submissions with a per-platform filter. Rows link
 * to the original problem via the safe external-open path.
 */
export function RecentSubmissions({
  submissions,
}: {
  submissions: Submission[];
}) {
  const [filter, setFilter] = useState<PlatformId | null>(null);

  const availablePlatforms = useMemo(() => {
    const seen = new Set<PlatformId>();
    for (const submission of submissions) {
      seen.add(submission.identity.platform);
    }
    return (Object.keys(PLATFORM_LABELS) as PlatformId[]).filter((id) =>
      seen.has(id),
    );
  }, [submissions]);

  const rows = useMemo(
    () =>
      submissions
        .filter(
          (submission) =>
            filter === null || submission.identity.platform === filter,
        )
        .slice(0, MAX_ROWS),
    [submissions, filter],
  );

  if (submissions.length === 0) return null;

  return (
    <section aria-label="最近提交" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl tracking-tight text-[var(--text-primary)]">
          最近提交
        </h2>
        <div className="flex flex-wrap gap-2">
          <FilterChip
            label="全部"
            active={filter === null}
            onClick={() => setFilter(null)}
          />
          {availablePlatforms.map((platform) => (
            <FilterChip
              key={platform}
              label={PLATFORM_LABELS[platform]}
              active={filter === platform}
              onClick={() =>
                setFilter((current) =>
                  current === platform ? null : platform,
                )
              }
            />
          ))}
        </div>
      </div>

      <ul className="mt-4 divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
        {rows.map((submission) => (
          <li
            key={`${submission.identity.platform}:${submission.id}`}
            className="flex items-center gap-4 px-4 py-3"
          >
            <span className="shrink-0 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]">
              {PLATFORM_LABELS[submission.identity.platform]}
            </span>
            <div className="min-w-0 flex-1">
              {submission.problemUrl ? (
                <button
                  type="button"
                  onClick={() => openExternal(submission.problemUrl)}
                  className="block max-w-full truncate text-left text-sm text-[var(--text-primary)] hover:underline"
                >
                  {submission.problemName || submission.problemId}
                </button>
              ) : (
                <p className="truncate text-sm text-[var(--text-primary)]">
                  {submission.problemName || submission.problemId}
                </p>
              )}
              <p className="mt-0.5 text-xs text-[var(--text-tertiary)]">
                {formatSubmittedAt(submission.submittedAt)}
                {submission.language ? ` · ${submission.language}` : ""}
              </p>
            </div>
            <span
              className={`shrink-0 text-xs font-medium ${verdictClass(submission.verdict)}`}
            >
              {VERDICT_LABELS[submission.verdict] ?? submission.verdict}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs transition active:scale-[0.98] ${
        active
          ? "border-[var(--accent)] text-[var(--text-primary)]"
          : "border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
      }`}
    >
      {label}
    </button>
  );
}
