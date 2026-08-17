import type { PlatformId } from "../domain";
import { getAtCRankColor } from "./atc-rank";
import { getCfBandColor } from "../features/ratings/combinedRatingChart";

/** 段位文字的官方颜色:CF/牛客用 CF 色阶,AtCoder 用官方八色。 */
export function getRankColor(
  platform: PlatformId,
  rating: number | null,
): string | null {
  if (rating === null) return null;
  if (platform === "atcoder") return getAtCRankColor(rating);
  return getCfBandColor(rating);
}
