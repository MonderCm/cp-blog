import {
  DEFAULT_APP_SETTINGS,
  normalizeAppSettings,
  SETTINGS_KEY,
  type AppSettings,
} from "./model";
import type { SettingsRepository } from "./repository";

/**
 * Browser-local settings store used by the Vite dev build and as the interim
 * runtime until the Tauri SQL plugin is wired. The production desktop build
 * should swap this for `SqliteSettingsRepository` (see
 * `src/infrastructure/repositories/sqliteSettingsRepository.ts`).
 */
export class LocalSettingsRepository implements SettingsRepository {
  constructor(private readonly storage: Storage) {}

  async get(): Promise<AppSettings> {
    const raw = this.storage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_APP_SETTINGS);
    try {
      return normalizeAppSettings(JSON.parse(raw));
    } catch {
      return structuredClone(DEFAULT_APP_SETTINGS);
    }
  }

  async save(settings: AppSettings): Promise<void> {
    const normalized = normalizeAppSettings(settings);
    this.storage.setItem(SETTINGS_KEY, JSON.stringify(normalized));
  }
}
