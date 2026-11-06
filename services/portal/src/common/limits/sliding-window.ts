import type { Clock } from '../time.js';

export interface HitStore {
  count(bucket: string, key: string, since: Date): Promise<number>;
  add(bucket: string, key: string, at: Date): Promise<void>;
  reset(bucket: string, key: string): Promise<void>;
}

export class SlidingWindowCounter {
  constructor(
    private readonly bucket: string,
    private readonly windowMs: number,
    private readonly store: HitStore,
    private readonly clock: Clock,
  ) {}

  count(key: string): Promise<number> {
    return this.store.count(this.bucket, key, new Date(this.clock.now().getTime() - this.windowMs));
  }

  add(key: string): Promise<void> {
    return this.store.add(this.bucket, key, this.clock.now());
  }

  reset(key: string): Promise<void> {
    return this.store.reset(this.bucket, key);
  }
}
