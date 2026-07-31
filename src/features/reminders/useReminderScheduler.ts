import { useEffect, useRef } from "react";

import { useSettings } from "../settings/useSettings";
import { useContests } from "../contests/useContests";
import { DEFAULT_APP_SETTINGS } from "../settings/model";
import {
  createReminderScheduler,
  type ReminderScheduler,
} from "./reminderScheduler";
import { sendReminder } from "./reminderNotify";

/**
 * Keeps a process-wide reminder scheduler in sync with the latest contest list
 * and reminder settings. Mount this once near the app root. It triggers no UI
 * of its own; it only schedules native reminders via the Tauri bridge.
 *
 * In the browser dev build the Tauri invoke is absent, so `sendReminder` falls
 * back to the Web Notifications API or a console line — safe and observable.
 */
export function useReminderScheduler(): void {
  const { settings } = useSettings();
  const { contests } = useContests();
  const schedulerRef = useRef<ReminderScheduler | null>(null);

  if (schedulerRef.current === null) {
    schedulerRef.current = createReminderScheduler({
      now: () => new Date(),
      setTimeout: (callback, ms) => setTimeout(callback, ms),
      clearTimeout: (handle) =>
        clearTimeout(handle as ReturnType<typeof setTimeout>),
      send: sendReminder,
    });
  }

  useEffect(() => {
    schedulerRef.current?.update({
      contests,
      reminders: settings?.reminders ?? DEFAULT_APP_SETTINGS.reminders,
    });
  }, [contests, settings]);

  useEffect(() => {
    return () => {
      schedulerRef.current?.stop();
      schedulerRef.current = null;
    };
  }, []);
}
