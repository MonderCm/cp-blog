export interface DatabaseExecuteResult {
  rowsAffected: number;
  lastInsertId?: number;
}

export interface DatabasePort {
  select<T>(query: string, bindValues?: unknown[]): Promise<T[]>;
  execute(
    query: string,
    bindValues?: unknown[],
  ): Promise<DatabaseExecuteResult>;
}
