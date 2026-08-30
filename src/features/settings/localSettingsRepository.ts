import {
  DEFAULT_APP_SETTINGS,
  normalizeAppSettings,
  SETTINGS_KEY,
  type AppSettings,
} from "./model";
import type { SettingsRepository } from "./repository";

/**
 * Browser-local settings store backed by any `Storage` implementation
 * (typically `window.localStorage`).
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
