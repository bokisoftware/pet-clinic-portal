type Entry<V> = { value: Promise<V>; expiresAt: number };

export type AnswerCacheOptions = { ttlMs: number; maxEntries: number };

export class AnswerCache<V> {
  private readonly entries = new Map<string, Entry<V>>();

  constructor(private readonly options: AnswerCacheOptions) {}

  remember(key: string, now: number, produce: () => Promise<V>): Promise<V> {
    const known = this.entries.get(key);
    if (known && known.expiresAt > now) return known.value;
    const value: Promise<V> = produce().catch((error: unknown) => {
      if (this.entries.get(key)?.value === value) this.entries.delete(key);
      throw error;
    });
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: now + this.options.ttlMs });
    for (const oldest of this.entries.keys()) {
      if (this.entries.size <= this.options.maxEntries) break;
      this.entries.delete(oldest);
    }
    return value;
  }

  forgetOthers(prefix: string, keep: string): void {
    for (const key of this.entries.keys())
      if (key.startsWith(prefix) && key !== keep) this.entries.delete(key);
  }
}
