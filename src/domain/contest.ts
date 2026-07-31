import type { PlatformId } from "./platform";

export interface Contest {
  id: string;
  platform: PlatformId;
  name: string;
  startsAt: string;
  durationSeconds: number;
  url: string;
  rated: boolean | null;
}
