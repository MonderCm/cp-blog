import type {
  ContestIdentity,
  FavoriteContest,
  FavoriteContestInput,
  FavoritesRepository,
} from "../../features/favorites/repository";
import type { DatabasePort } from "../database/port";

interface FavoriteContestRow {
  platform: FavoriteContest["platform"];
  contest_id: string;
  name: string;
  starts_at: string;
  duration_seconds: number;
  url: string;
  rated: number | null;
  note: string;
  created_at: string;
  updated_at: string;
}

function rowToFavorite(row: FavoriteContestRow): FavoriteContest {
  return {
    id: row.contest_id,
    platform: row.platform,
    name: row.name,
    startsAt: row.starts_at,
    durationSeconds: row.duration_seconds,
    url: row.url,
    rated: row.rated === null ? null : row.rated === 1,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteFavoritesRepository implements FavoritesRepository {
  constructor(private readonly database: DatabasePort) {}

  async list(): Promise<FavoriteContest[]> {
    const rows = await this.database.select<FavoriteContestRow>(
      `SELECT platform, contest_id, name, starts_at, duration_seconds,
              url, rated, note, created_at, updated_at
       FROM favorite_contests
       ORDER BY starts_at ASC, platform ASC, contest_id ASC`,
    );
    return rows.map(rowToFavorite);
  }

  async save({ contest, note = "" }: FavoriteContestInput): Promise<void> {
    const now = new Date().toISOString();
    await this.database.execute(
      `INSERT INTO favorite_contests (
         platform, contest_id, name, starts_at, duration_seconds,
         url, rated, note, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       ON CONFLICT(platform, contest_id) DO UPDATE SET
         name = excluded.name,
         starts_at = excluded.starts_at,
         duration_seconds = excluded.duration_seconds,
         url = excluded.url,
         rated = excluded.rated,
         note = excluded.note,
         updated_at = excluded.updated_at`,
      [
        contest.platform,
        contest.id,
        contest.name,
        contest.startsAt,
        contest.durationSeconds,
        contest.url,
        contest.rated === null ? null : contest.rated ? 1 : 0,
        note.trim(),
        now,
      ],
    );
  }

  async remove({ platform, contestId }: ContestIdentity): Promise<void> {
    await this.database.execute(
      "DELETE FROM favorite_contests WHERE platform = $1 AND contest_id = $2",
      [platform, contestId],
    );
  }
}
