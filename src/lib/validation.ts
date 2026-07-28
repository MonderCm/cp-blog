const HANDLE_RE = /^[A-Za-z0-9_.-]+$/;

export const PROFILE_LIMITS = {
  avatar: 256,
  name: 40,
  bio: 500,
  signature: 120,
  location: 80,
  cfHandle: 64,
  atcHandle: 64,
  ncHandle: 64,
} as const;

export function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  return cleaned.length <= maxLength ? cleaned : null;
}

export function cleanHandle(value: unknown, maxLength = 64): string | null {
  const cleaned = cleanText(value, maxLength);
  if (cleaned === null) return null;
  return cleaned === "" || HANDLE_RE.test(cleaned) ? cleaned : null;
}

export function isAllowedAvatar(value: string): boolean {
  return value === "/uploads/avatars/default.svg" ||
    /^\/uploads\/avatars\/[a-z0-9-]+_\d+\.webp$/.test(value);
}
