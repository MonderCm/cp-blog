import type { ReminderMessage } from "./reminderPlan";

interface TauriInternals {
  invoke: (
    command: string,
    payload?: Record<string, unknown>,
  ) => Promise<unknown>;
}

/**
 * Returns the Tauri IPC bridge when running inside the desktop shell, or null in
 * a plain browser (Vite dev / web preview).
 */
function resolveTauriInternals(host: unknown): TauriInternals | null {
  if (!host || typeof host !== "object") return null;
  const candidate = (host as Record<string, unknown>)["__TAURI_INTERNALS__"];
  if (!candidate || typeof candidate !== "object") return null;
  const invoke = (candidate as Record<string, unknown>)["invoke"];
  if (typeof invoke !== "function") return null;
  return { invoke: invoke.bind(candidate) as TauriInternals["invoke"] };
}

interface NotificationConstructor {
  new (title: string, options?: { body?: string }): unknown;
}

function resolveNotification(host: unknown): NotificationConstructor | null {
  if (!host || typeof host !== "object") return null;
  const ctor = (host as { Notification?: unknown }).Notification;
  return typeof ctor === "function" ? (ctor as NotificationConstructor) : null;
}

/**
 * Deliver a reminder message. Inside the Tauri shell the notification plugin is
 * used so the OS shows a native notification; in a plain browser we fall back to
 * the Web Notifications API, then to a console line so the reminder is never
 * silently lost.
 *
 * Note: the desktop path requires the Rust side to register
 * `tauri-plugin-notification` with a `notification:allow-notify` capability.
 * Until the Tauri build is verified (P1-02), the browser/console fallback keeps
 * behaviour safe and observable.
 */
export async function sendReminder(
  message: ReminderMessage,
  host: unknown = globalThis,
): Promise<void> {
  const tauri = resolveTauriInternals(host);
  if (tauri) {
    try {
      await tauri.invoke("plugin:notification|notify", {
        title: message.title,
        body: message.body,
      });
      return;
    } catch {
      // Fall through to the browser/console path.
    }
  }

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
