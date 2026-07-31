import type {
  ContestIdentity,
  FavoriteContest,
  FavoriteContestInput,
  FavoritesRepository,
} from "./repository";
import { LocalFavoritesRepository } from "./localFavoritesRepository";
import { SqliteFavoritesRepository } from "../../infrastructure/repositories/sqliteFavoritesRepository";

function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const internals = (window as unknown as Record<string, unknown>)[
    "__TAURI_INTERNALS__"
  ];
  return !!internals && typeof internals === "object";
}

function resolveLocalStorage(): Storage {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  throw new Error("No browser storage available in non-Tauri environment.");
}

/**
 * Lazily-delegating favorites repository. On first access, detects the runtime:
 * - Tauri shell: uses SqliteFavoritesRepository backed by the Tauri SQL plugin.
 * - Plain browser (Vite dev): falls back to LocalFavoritesRepository (localStorage).
 *
 * Consumers (useFavorites) see the same async FavoritesRepository interface.
 */
class DelegatingFavoritesRepository implements FavoritesRepository {
  private delegate: Promise<FavoritesRepository> | null = null;

  private resolve(): Promise<FavoritesRepository> {
    this.delegate ??= isTauriRuntime()
      ? import("../../infrastructure/database/client")
          .then(({ getDatabase }) => getDatabase())
          .then((db) => new SqliteFavoritesRepository(db))
      : Promise.resolve(new LocalFavoritesRepository(resolveLocalStorage()));
    return this.delegate;
  }

  async list(): Promise<FavoriteContest[]> {
    return (await this.resolve()).list();
  }

  async save(input: FavoriteContestInput): Promise<void> {
    return (await this.resolve()).save(input);
  }

  async remove(identity: ContestIdentity): Promise<void> {
    return (await this.resolve()).remove(identity);
  }
}

export const favoritesRepository: FavoritesRepository =
  new DelegatingFavoritesRepository();
