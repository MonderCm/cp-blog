import {
  DEFAULT_APP_SETTINGS,
  normalizeAppSettings,
  SETTINGS_KEY,
  type AppSettings,
} from "../../features/settings/model";
import type { SettingsRepository } from "../../features/settings/repository";
import type { DatabasePort } from "../database/port";

interface SettingsRow {
  value_json: string;
}

export class SqliteSettingsRepository implements SettingsRepository {
  constructor(private readonly database: DatabasePort) {}

  async get(): Promise<AppSettings> {
    const rows = await this.database.select<SettingsRow>(
      "SELECT value_json FROM app_settings WHERE key = $1 LIMIT 1",
      [SETTINGS_KEY],
    );
    const row = rows[0];
    if (!row) return structuredClone(DEFAULT_APP_SETTINGS);

    try {
      return normalizeAppSettings(JSON.parse(row.value_json));
    } catch {
      return structuredClone(DEFAULT_APP_SETTINGS);
    }
  }

  async save(settings: AppSettings): Promise<void> {
    const normalized = normalizeAppSettings(settings);
    await this.database.execute(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT(key) DO UPDATE SET
         value_json = excluded.value_json,
         updated_at = excluded.updated_at`,
      [SETTINGS_KEY, JSON.stringify(normalized), new Date().toISOString()],
    );
  }
}
