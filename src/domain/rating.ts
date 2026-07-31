import type { PlatformIdentity } from "./platform";

export interface RatingPoint {
  occurredAt: string;
  rating: number;
  contestId: string | null;
  contestName: string | null;
  rank: number | null;
}

export interface RatingSummary {
  identity: PlatformIdentity;
  current: number | null;
  maximum: number | null;
  rankLabel: string | null;
  maxRankLabel: string | null;
  history: RatingPoint[];
}
