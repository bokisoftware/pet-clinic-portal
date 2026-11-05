import type { RateLimitsRepo } from '../../src/domain/repositories/rate-limits.repository.js';

type Hit = { bucket: string; key: string; at: Date };

export class FakeRateLimitsRepository implements RateLimitsRepo {
  hits: Hit[] = [];

  async count(bucket: string, key: string, since: Date): Promise<number> {
    return this.hits.filter((hit) => hit.bucket === bucket && hit.key === key && hit.at > since).length;
  }

  async add(bucket: string, key: string, at: Date): Promise<void> {
    this.hits.push({ bucket, key, at });
  }

  async reset(bucket: string, key: string): Promise<void> {
    this.hits = this.hits.filter((hit) => hit.bucket !== bucket || hit.key !== key);
  }

  async deleteBefore(before: Date): Promise<number> {
    const kept = this.hits.filter((hit) => hit.at >= before);
    const removed = this.hits.length - kept.length;
    this.hits = kept;
    return removed;
  }
}
