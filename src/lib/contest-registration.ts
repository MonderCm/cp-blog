export type ContestRegistrationStatus = "registered" | "unregistered" | "unknown";

export interface RegistrationContestRef {
  id: string;
  platform: "Codeforces" | "AtCoder" | "牛客网";
  url: string;
  name: string;
  account?: string;
}

export interface RegistrationCheckResult {
  id: string;
  status: ContestRegistrationStatus;
  checkedAt: number;
  reason?: string;
}

export const REGISTRATION_BRIDGE = {
  requestType: "CP_BLOG_REGISTRATION_CHECK",
  responseType: "CP_BLOG_REGISTRATION_RESULT",
  protocolVersion: 1,
} as const;

export function contestRegistrationId(platform: RegistrationContestRef["platform"], url: string): string {
  try {
    const parsed = new URL(url);
    if (platform === "Codeforces") {
      const match = parsed.pathname.match(/\/(?:contest|contests)\/(\d+)/);
      if (match) return `cf:${match[1]}`;
    }
    if (platform === "AtCoder") {
      const match = parsed.pathname.match(/\/contests\/([^/]+)/);
      if (match) return `atc:${match[1].toLowerCase()}`;
    }
    const match = parsed.pathname.match(/\/contest\/(\d+)/);
    if (match) return `nc:${match[1]}`;
  } catch {
    // Use a deterministic fallback below for malformed URLs.
  }
  return `${platform}:${url}`;
}

export function normalizeRegistrationResults(
  requestedIds: ReadonlySet<string>,
  value: unknown,
  now = Date.now(),
): RegistrationCheckResult[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const results: RegistrationCheckResult[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const source = item as Record<string, unknown>;
    const id = typeof source.id === "string" ? source.id : "";
    const status = source.status;
    if (!requestedIds.has(id) || seen.has(id)) continue;
    if (status !== "registered" && status !== "unregistered" && status !== "unknown") continue;
    const checkedAt = typeof source.checkedAt === "number" && Number.isFinite(source.checkedAt)
      ? source.checkedAt
      : now;
    results.push({
      id,
      status,
      checkedAt,
      ...(typeof source.reason === "string" && source.reason ? { reason: source.reason.slice(0, 160) } : {}),
    });
    seen.add(id);
  }
  return results;
}
