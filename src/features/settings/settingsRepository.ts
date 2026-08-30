import type { SettingsRepository } from "./repository";
import { LocalSettingsRepository } from "./localSettingsRepository";

/**
 * App-wide settings repository. The app runs purely in the browser, so this is
 * a LocalSettingsRepository backed by `window.localStorage`. Consumers
 * (useSettings) see the async SettingsRepository interface.
 */
export const settingsRepository: SettingsRepository =
  new LocalSettingsRepository(window.localStorage);
