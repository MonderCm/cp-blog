import type { AppSettings } from "./model";
import type { SettingsRepository } from "./repository";
import { LocalSettingsRepository } from "./localSettingsRepository";
import { SqliteSettingsRepository } from "../../infrastructure/repositories/sqliteSettingsRepository";

export function isTauriRuntime(): boolean {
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
 * Lazily-delegating settings repository. On first access, detects the runtime:
 * - Tauri shell: uses SqliteSettingsRepository backed by the Tauri SQL plugin.
 * - Plain browser (Vite dev): falls back to LocalSettingsRepository (localStorage).
 *
 * Consumers (useSettings) see the same async SettingsRepository interface.
 */
class DelegatingSettingsRepository implements SettingsRepository {
  private delegate: Promise<SettingsRepository> | null = null;

  private resolve(): Promise<SettingsRepository> {
    this.delegate ??= isTauriRuntime()
      ? import("../../infrastructure/database/client")
          .then(({ getDatabase }) => getDatabase())
          .then((db) => new SqliteSettingsRepository(db))
      : Promise.resolve(new LocalSettingsRepository(resolveLocalStorage()));
    return this.delegate;
  }

  async get(): Promise<AppSettings> {
    return (await this.resolve()).get();
  }

  async save(settings: AppSettings): Promise<void> {
    return (await this.resolve()).save(settings);
  }
}

export const settingsRepository: SettingsRepository =
  new DelegatingSettingsRepository();
