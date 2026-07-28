interface CacheRecord<V> {
  value: V;
  expiresAt: number;
}

export class BoundedCache<K, V> {
  private readonly entries = new Map<K, CacheRecord<V>>();

  constructor(
    private readonly maxSize: number,
    private readonly defaultTtlMs: number,
  ) {
    if (!Number.isInteger(maxSize) || maxSize < 1) throw new Error("maxSize must be a positive integer");
    if (!Number.isFinite(defaultTtlMs) || defaultTtlMs <= 0) throw new Error("defaultTtlMs must be positive");
  }

  get(key: K): V | undefined {
    const record = this.entries.get(key);
    if (!record) return undefined;
    if (record.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, record);
    return record.value;
  }

  set(key: K, value: V, ttlMs = this.defaultTtlMs): void {
    const expiresAt = Date.now() + ttlMs;
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt });
    this.prune();
  }

  delete(key: K): boolean {
    return this.entries.delete(key);
  }

  has(key: K): boolean {
    return this.get(key) !== undefined;
  }

  get size(): number {
    this.removeExpired();
    return this.entries.size;
  }

  private prune(): void {
    this.removeExpired();
    while (this.entries.size > this.maxSize) {
      const oldest = this.entries.keys().next().value as K | undefined;
      if (oldest === undefined) return;
      this.entries.delete(oldest);
    }
  }

  private removeExpired(): void {
    const now = Date.now();
    for (const [key, record] of this.entries) {
      if (record.expiresAt <= now) this.entries.delete(key);
    }
  }
}
