import { PLATFORM_IDS, type Contest, type PlatformId } from "../../domain";
import { normalizeAppSettings, type AppSettings } from "../settings/model";

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupFavoriteContest extends Contest {
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppBackupV1 {
  schemaVersion: 1;
  exportedAt: string;
  settings: AppSettings;
  favorites: BackupFavoriteContest[];
}

export interface BackupValidationSuccess {
  ok: true;
  value: AppBackupV1;
}

export interface BackupValidationFailure {
  ok: false;
  errors: string[];
}

export type BackupValidationResult =
  BackupValidationSuccess | BackupValidationFailure;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function isPlatform(value: unknown): value is PlatformId {
  return (
    typeof value === "string" && PLATFORM_IDS.includes(value as PlatformId)
  );
}

function parseFavorite(
  value: unknown,
  index: number,
  errors: string[],
): BackupFavoriteContest | null {
  if (!isRecord(value)) {
    errors.push(`favorites[${index}] must be an object`);
    return null;
  }

  const requiredStrings = [
    "id",
    "name",
    "startsAt",
    "url",
    "note",
    "createdAt",
    "updatedAt",
  ] as const;
  for (const field of requiredStrings) {
    if (typeof value[field] !== "string") {
      errors.push(`favorites[${index}].${field} must be a string`);
    }
  }
  if (!isPlatform(value.platform)) {
    errors.push(`favorites[${index}].platform is unsupported`);
  }
  if (
    !Number.isInteger(value.durationSeconds) ||
    Number(value.durationSeconds) < 0
  ) {
    errors.push(
      `favorites[${index}].durationSeconds must be a non-negative integer`,
    );
  }
  if (value.rated !== null && typeof value.rated !== "boolean") {
    errors.push(`favorites[${index}].rated must be boolean or null`);
  }
  for (const field of ["startsAt", "createdAt", "updatedAt"] as const) {
    if (!isIsoDate(value[field])) {
      errors.push(`favorites[${index}].${field} must be an ISO date`);
    }
  }
  try {
    const url = new URL(String(value.url));
    if (url.protocol !== "https:") {
      errors.push(`favorites[${index}].url must use https`);
    }
  } catch {
    errors.push(`favorites[${index}].url must be a valid URL`);
  }

  if (errors.some((error) => error.startsWith(`favorites[${index}]`))) {
    return null;
  }

  return value as unknown as BackupFavoriteContest;
}

export function validateBackup(value: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!isRecord(value))
    return { ok: false, errors: ["backup must be an object"] };
  if (value.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    errors.push(`schemaVersion must be ${BACKUP_SCHEMA_VERSION}`);
  }
  if (!isIsoDate(value.exportedAt))
    errors.push("exportedAt must be an ISO date");
  if (!isRecord(value.settings)) errors.push("settings must be an object");
  if (!Array.isArray(value.favorites))
    errors.push("favorites must be an array");
  if (errors.length > 0) return { ok: false, errors };

  const favorites = (value.favorites as unknown[])
    .map((favorite, index) => parseFavorite(favorite, index, errors))
    .filter((favorite): favorite is BackupFavoriteContest => favorite !== null);
  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      schemaVersion: 1,
      exportedAt: value.exportedAt as string,
      settings: normalizeAppSettings(value.settings),
      favorites,
    },
  };
}

export function serializeBackup(backup: AppBackupV1): string {
  const validated = validateBackup(backup);
  if (!validated.ok) {
    throw new Error(
      `Cannot serialize invalid backup: ${validated.errors.join("; ")}`,
    );
  }
  return `${JSON.stringify(validated.value, null, 2)}\n`;
}
