export const PLATFORM_IDS = ["codeforces", "atcoder", "nowcoder"] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export const PLATFORM_CAPABILITIES = [
  "profile",
  "rating",
  "ratingHistory",
  "submissions",
  "contests",
] as const;

export type PlatformCapability = (typeof PLATFORM_CAPABILITIES)[number];

export interface PlatformIdentity {
  platform: PlatformId;
  handle: string;
}

export interface PlatformDescriptor {
  id: PlatformId;
  displayName: string;
  identityLabel: string;
  capabilities: ReadonlySet<PlatformCapability>;
}
