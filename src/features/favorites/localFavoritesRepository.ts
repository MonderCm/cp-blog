import { PLATFORM_IDS, type PlatformId } from "../../domain";
import type {
  ContestIdentity,
  FavoriteContest,
  FavoriteContestInput,
  FavoritesRepository,
} from "./repository";

export const FAVORITES_KEY = "favorite-contests-v1";

function isPlatformId(value: unknown): value is PlatformId {
  return (
    typeof value === "string" &&
    (PLATFORM_IDS as readonly string[]).includes(value)
  );
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

/**
 * Validates a single stored record. Corrupt records are dropped instead of
 * poisoning the whole list, so one bad entry never hides valid favorites.
 */
export function normalizeFavoriteRecord(
  value: unknown,
): FavoriteContest | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Partial<FavoriteContest>;
  if (!isPlatformId(record.platform)) return null;
  if (typeof record.id !== "string" || record.id.length === 0) return null;
  if (typeof record.name !== "string" || record.name.length === 0) return null;
  if (!isValidIsoDate(record.startsAt)) return null;
  if (
    typeof record.durationSeconds !== "number" ||
    !Number.isFinite(record.durationSeconds)
  ) {
    return null;
  }
  if (typeof record.url !== "string") return null;
  if (typeof record.rated !== "boolean" && record.rated !== null) return null;
  if (!isValidIsoDate(record.createdAt)) return null;
  if (!isValidIsoDate(record.updatedAt)) return null;
  return {
    id: record.id,
    platform: record.platform,
    name: record.name,
    startsAt: record.startsAt,
    durationSeconds: record.durationSeconds,
    url: record.url,
    rated: record.rated,
    note: typeof record.note === "string" ? record.note : "",
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function normalizeFavoriteList(value: unknown): FavoriteContest[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const favorites: FavoriteContest[] = [];
  for (const entry of value) {
    const favorite = normalizeFavoriteRecord(entry);
    if (!favorite) continue;
    const key = `${favorite.platform}:${favorite.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    favorites.push(favorite);
  }
  return favorites.sort(
    (a, b) =>
      a.startsAt.localeCompare(b.startsAt) ||
      a.platform.localeCompare(b.platform) ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Browser-local favorites store used by the Vite dev build and as the interim
 * runtime until the Tauri SQL plugin is wired. The production desktop build
 * should swap this for `SqliteFavoritesRepository` (see
 * `src/infrastructure/repositories/sqliteFavoritesRepository.ts`).
 */
export class LocalFavoritesRepository implements FavoritesRepository {
  constructor(
    private readonly storage: Storage,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async list(): Promise<FavoriteContest[]> {
    const raw = this.storage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    try {
      return normalizeFavoriteList(JSON.parse(raw));
    } catch {
      return [];
    }
  }

  async save({ contest, note = "" }: FavoriteContestInput): Promise<void> {
    const favorites = await this.list();
    const timestamp = this.now();
    const existing = favorites.find(
      (item) => item.platform === contest.platform && item.id === contest.id,
    );
    const next: FavoriteContest = {
      ...contest,
      note: note.trim(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };
    const merged = favorites
      .filter(
        (item) =>
          !(item.platform === contest.platform && item.id === contest.id),
      )
      .concat(next);
    this.storage.setItem(
      FAVORITES_KEY,
      JSON.stringify(normalizeFavoriteList(merged)),
    );
  }

  async remove({ platform, contestId }: ContestIdentity): Promise<void> {
    const favorites = await this.list();
    const remaining = favorites.filter(
      (item) => !(item.platform === platform && item.id === contestId),
    );
    this.storage.setItem(FAVORITES_KEY, JSON.stringify(remaining));
  }
}
