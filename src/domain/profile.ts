import type { PlatformIdentity } from "./platform";

export interface UserProfile {
  identity: PlatformIdentity;
  displayName: string;
  profileUrl: string;
  avatarUrl: string | null;
}
