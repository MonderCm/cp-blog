import type { ReminderMessage } from "./reminderPlan";

interface NotificationConstructor {
  new (title: string, options?: { body?: string }): unknown;
}

function resolveNotification(host: unknown): NotificationConstructor | null {
  if (!host || typeof host !== "object") return null;
  const ctor = (host as { Notification?: unknown }).Notification;
  return typeof ctor === "function" ? (ctor as NotificationConstructor) : null;
}

/**
 * Deliver a reminder message via the Web Notifications API. When notifications
 * are unavailable, denied, or construction fails, degrade to a console line so
 * the reminder is never silently lost.
 */
export async function sendReminder(
  message: ReminderMessage,
  host: unknown = globalThis,
): Promise<void> {
  const NotificationCtor = resolveNotification(host);
  if (NotificationCtor) {
    try {
      void new NotificationCtor(message.title, { body: message.body });
      return;
    } catch {
      // Permission denied or construction failed; degrade to console.
    }
  }

  console.info(`[reminder] ${message.title}: ${message.body}`);
}
