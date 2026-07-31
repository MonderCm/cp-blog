import type {
  FavoriteContest,
  FavoritesRepository,
} from "../favorites/repository";
import type { SettingsRepository } from "../settings/repository";
import {
  serializeBackup,
  validateBackup,
  type AppBackupV1,
  type BackupValidationResult,
} from "./schema";

export class BackupService {
  constructor(
    private readonly settingsRepository: SettingsRepository,
    private readonly favoritesRepository: FavoritesRepository,
  ) {}

  async exportToString(now = new Date()): Promise<string> {
    const [settings, favorites] = await Promise.all([
      this.settingsRepository.get(),
      this.favoritesRepository.list(),
    ]);
    const backup: AppBackupV1 = {
      schemaVersion: 1,
      exportedAt: now.toISOString(),
      settings,
      favorites,
    };
    return serializeBackup(backup);
  }

  validateImport(content: string): BackupValidationResult {
    try {
      return validateBackup(JSON.parse(content));
    } catch {
      return { ok: false, errors: ["backup is not valid JSON"] };
    }
  }

  async importValidated(backup: AppBackupV1): Promise<void> {
    const validation = validateBackup(backup);
    if (!validation.ok) {
      throw new Error(`Invalid backup: ${validation.errors.join("; ")}`);
    }

    await this.settingsRepository.save(validation.value.settings);
    for (const favorite of validation.value.favorites) {
      await this.favoritesRepository.save({
        contest: favoriteToContest(favorite),
        note: favorite.note,
      });
    }
  }
}

function favoriteToContest(favorite: FavoriteContest) {
  return {
    id: favorite.id,
    platform: favorite.platform,
    name: favorite.name,
    startsAt: favorite.startsAt,
    durationSeconds: favorite.durationSeconds,
    url: favorite.url,
    rated: favorite.rated,
  };
}
