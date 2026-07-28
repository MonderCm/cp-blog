import { isTransientDatabaseError } from "@/lib/database-retry";

const DEVELOPMENT_DATABASE_TIMEOUT_MS = 2_500;
const DEVELOPMENT_CIRCUIT_COOLDOWN_MS = 30_000;

const globalDatabaseState = globalThis as typeof globalThis & {
  cpBlogDatabaseUnavailableUntil?: number;
};

class DevelopmentDatabaseTimeoutError extends Error {
  retryable = true;
  code = "CP_DEV_DB_TIMEOUT";

  constructor() {
    super("Development database did not respond in time");
    this.name = "DevelopmentDatabaseTimeoutError";
  }
}

function circuitOpen(): boolean {
  return process.env.NODE_ENV === "development"
    && (globalDatabaseState.cpBlogDatabaseUnavailableUntil ?? 0) > Date.now();
}

function openCircuit() {
  globalDatabaseState.cpBlogDatabaseUnavailableUntil = Date.now() + DEVELOPMENT_CIRCUIT_COOLDOWN_MS;
}

/**
 * Development-only fast failure for remote database outages.
 * Production always waits for the real database and never silently falls back.
 */
export async function withDatabaseAvailabilityGuard<T>(operation: () => Promise<T>): Promise<T> {
  if (process.env.NODE_ENV !== "development") return operation();
  if (circuitOpen()) throw new DevelopmentDatabaseTimeoutError();

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new DevelopmentDatabaseTimeoutError()), DEVELOPMENT_DATABASE_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    if (error instanceof DevelopmentDatabaseTimeoutError || isTransientDatabaseError(error)) openCircuit();
    throw error;
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}
