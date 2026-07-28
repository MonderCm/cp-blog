const TRANSIENT_PRISMA_CODES = new Set(["P1001", "P1002", "P1011", "P1017", "P2024", "CP_DEV_DB_TIMEOUT"]);
const TRANSIENT_MESSAGE_PARTS = [
  "can't reach database server",
  "error opening a tls connection",
  "server has closed the connection",
  "timed out",
];

interface DatabaseErrorShape {
  code?: unknown;
  errorCode?: unknown;
  message?: unknown;
  retryable?: unknown;
}

export function isTransientDatabaseError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as DatabaseErrorShape;
  if (candidate.retryable === true) return true;

  const code = typeof candidate.code === "string"
    ? candidate.code
    : typeof candidate.errorCode === "string"
      ? candidate.errorCode
      : "";
  if (TRANSIENT_PRISMA_CODES.has(code)) return true;

  const message = typeof candidate.message === "string" ? candidate.message.toLowerCase() : "";
  return TRANSIENT_MESSAGE_PARTS.some((part) => message.includes(part));
}

export async function withTransientDatabaseRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 250,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts || !isTransientDatabaseError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * attempt));
    }
  }
  throw lastError;
}
