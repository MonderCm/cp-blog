import { HttpClient } from "../infrastructure/http/client";
import { AtCoderAdapter } from "./atcoder/adapter";
import { CodeforcesAdapter } from "./codeforces/adapter";
import { NowCoderAdapter } from "./nowcoder/adapter";
import type { PlatformAdapter } from "./contracts";
import type { PlatformId } from "../domain";

export function createPlatformAdapters(
  http: HttpClient,
): Record<PlatformId, PlatformAdapter> {
  return {
    codeforces: new CodeforcesAdapter(http),
    atcoder: new AtCoderAdapter(http),
    nowcoder: new NowCoderAdapter(http),
  };
}

/**
 * App-wide platform adapter registry. The HTTP client defaults to the Tauri
 * HTTP plugin; in the Vite dev build the same adapter surface is reused with an
 * injected `HttpClient` (see the contest sync tests).
 */
export const platformAdapters: Record<PlatformId, PlatformAdapter> =
  createPlatformAdapters(new HttpClient());
