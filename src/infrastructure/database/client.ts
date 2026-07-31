import Database from "@tauri-apps/plugin-sql";

import type { DatabasePort } from "./port";

const DATABASE_URL = "sqlite:oj-helper.db";

let databasePromise: Promise<Database> | null = null;

export function getDatabase(): Promise<Database & DatabasePort> {
  databasePromise ??= Database.load(DATABASE_URL);
  return databasePromise;
}

export async function closeDatabase(): Promise<void> {
  if (!databasePromise) return;
  const database = await databasePromise;
  await database.close();
  databasePromise = null;
}
