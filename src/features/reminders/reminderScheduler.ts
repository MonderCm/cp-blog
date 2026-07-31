import type { Contest } from "../../domain";
import type { AppSettings } from "../settings/model";
import {
  buildReminderPlan,
  formatReminderMessage,
  nextReminderDelayMs,
  type ReminderEntry,
  type ReminderMessage,
} from "./reminderPlan";

export interface ReminderSchedulerDependencies {
  /** Returns the current time. Injected so the scheduler is unit-testable. */
  now: () => Date;
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  /** Delivers the reminder. May be async; failures never break later reminders. */
  send: (message: ReminderMessage) => void | Promise<void>;
}

export interface ReminderSchedulerInput {
  contests: Contest[];
  reminders: AppSettings["reminders"];
  /** When set, only contests whose `platform:id` is included are reminded. */
  favoriteKeys?: ReadonlySet<string>;
}

export interface ReminderScheduler {
  /** Re-plan from the latest contests/settings. Safe to call repeatedly. */
  update(input: ReminderSchedulerInput): void;
  /** Cancel any pending timer and stop delivering reminders. */
  stop(): void;
}

/**
 * Creates a reminder scheduler that turns the current contest list + reminder
 * settings into timed system notifications. All time and timer primitives are
 * injected, so the logic can be exercised deterministically in tests; the app
 * wires it to real timers and the Tauri notification bridge.
 *
 * Each contest fires at most once per session: the entry scheduled for the next
 * tick is captured up front and delivered when its timer elapses (so a reminder
 * is never dropped just because `now` has reached its `remindAt`), and its key
 * is recorded so re-planning after a refresh or time advance never re-fires it.
 * Disabled reminders, or an empty/elapsed plan, schedule nothing.
 */
export function createReminderScheduler(
  deps: ReminderSchedulerDependencies,
): ReminderScheduler {
  let timer: unknown = null;
  const fired = new Set<string>();
  let input: ReminderSchedulerInput | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      deps.clearTimeout(timer);
      timer = null;
    }
  }

  function computePlan(): ReminderEntry[] {
    if (!input) return [];
    const plan = buildReminderPlan(input.contests, {
      leadMinutes: input.reminders.leadMinutes,
      now: deps.now(),
      favoriteKeys: input.favoriteKeys,
    });
    return plan.filter((entry) => !fired.has(entry.key));
  }

  function fire(entry: ReminderEntry): void {
    timer = null;
    if (!input) return;
    if (fired.has(entry.key)) {
      reschedule();
      return;
    }
    fired.add(entry.key);
    const message = formatReminderMessage(entry);
    void Promise.resolve(deps.send(message)).catch(() => {
      // A single failed delivery must not disturb the remaining schedule.
    });
    reschedule();
  }

  function reschedule(): void {
    clearTimer();
    if (!input || !input.reminders.enabled) return;
    const plan = computePlan();
    if (plan.length === 0) return;
    const delay = nextReminderDelayMs(plan, deps.now());
    if (delay === null) return;
    // Capture the earliest entry and deliver exactly it when the timer elapses.
    const next = plan[0];
    timer = deps.setTimeout(() => fire(next), delay);
  }

  function update(next: ReminderSchedulerInput): void {
    const currentKeys = new Set(
      next.contests.map((contest) => `${contest.platform}:${contest.id}`),
    );
    for (const key of [...fired]) {
      if (!currentKeys.has(key)) fired.delete(key);
    }
    input = next;
    reschedule();
  }

  function stop(): void {
    clearTimer();
  }

  return { update, stop };
}
