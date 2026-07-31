import {
  PLATFORM_CAPABILITIES,
  PLATFORM_IDS,
  type PlatformCapability,
  type PlatformDescriptor,
  type PlatformErrorCode,
  type PlatformId,
} from "../domain";

export const PLATFORM_CAPABILITY_MATRIX: Readonly<
  Record<PlatformId, ReadonlySet<PlatformCapability>>
> = {
  codeforces: new Set(PLATFORM_CAPABILITIES),
  atcoder: new Set(["rating", "ratingHistory", "submissions", "contests"]),
  nowcoder: new Set(["rating", "ratingHistory", "contests"]),
};

export type PlatformOutcome =
  | "not_configured"
  | "not_found"
  | "unrated"
  | "unsupported"
  | "transient_failure";

export const PLATFORM_OUTCOME_SEMANTICS: Readonly<
  Record<
    PlatformOutcome,
    { errorCode: PlatformErrorCode | null; retryable: boolean }
  >
> = {
  not_configured: { errorCode: "not_configured", retryable: false },
  not_found: { errorCode: "not_found", retryable: false },
  unrated: { errorCode: null, retryable: false },
  unsupported: { errorCode: "unsupported", retryable: false },
  transient_failure: { errorCode: "network", retryable: true },
};

export function supportsCapability(
  platform: PlatformId,
  capability: PlatformCapability,
): boolean {
  return PLATFORM_CAPABILITY_MATRIX[platform].has(capability);
}

export function validatePlatformDescriptor(
  descriptor: PlatformDescriptor,
): void {
  const expected = PLATFORM_CAPABILITY_MATRIX[descriptor.id];
  if (!expected) {
    throw new Error(
      `Platform ${descriptor.id} is not in the V1 capability matrix`,
    );
  }

  for (const capability of PLATFORM_CAPABILITIES) {
    if (descriptor.capabilities.has(capability) !== expected.has(capability)) {
      throw new Error(
        `Platform ${descriptor.id} capability mismatch for ${capability}`,
      );
    }
  }
}

export function validateCapabilityMatrix(): void {
  for (const platform of PLATFORM_IDS) {
    for (const capability of PLATFORM_CAPABILITY_MATRIX[platform]) {
      if (!PLATFORM_CAPABILITIES.includes(capability)) {
        throw new Error(`Unknown ${platform} capability ${capability}`);
      }
    }
  }
}

validateCapabilityMatrix();
