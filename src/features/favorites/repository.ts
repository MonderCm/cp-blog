import type { Contest, PlatformId } from "../../domain";

export interface FavoriteContest extends Contest {
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteContestInput {
  contest: Contest;
  note?: string;
}

export interface ContestIdentity {
  platform: PlatformId;
  contestId: string;
}

export interface FavoritesRepository {
  list(): Promise<FavoriteContest[]>;
  save(input: FavoriteContestInput): Promise<void>;
  remove(identity: ContestIdentity): Promise<void>;
}
