import initialSql from "./migrations/001_initial.sql?raw";

export interface DatabaseMigration {
  version: number;
  description: string;
  sql: string;
}

export const DATABASE_SCHEMA_VERSION = 1;

export const DATABASE_MIGRATIONS: readonly DatabaseMigration[] = [
  {
    version: 1,
    description: "Initial local settings, favorites, cache and training data",
    sql: initialSql,
  },
];

export function validateMigrationSequence(
  migrations: readonly DatabaseMigration[],
): void {
  migrations.forEach((migration, index) => {
    const expectedVersion = index + 1;
    if (migration.version !== expectedVersion) {
      throw new Error(
        `Database migration sequence is invalid: expected ${expectedVersion}, received ${migration.version}`,
      );
    }
    if (!migration.sql.trim()) {
      throw new Error(`Database migration ${migration.version} is empty`);
    }
  });
}

validateMigrationSequence(DATABASE_MIGRATIONS);
