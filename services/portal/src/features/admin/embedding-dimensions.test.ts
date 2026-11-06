import { describe, expect, it } from 'vitest';
import { EMBEDDING_DIMENSIONS as PROVIDER_DIMENSIONS } from '../../common/ai/provider.js';
import { EMBEDDING_DIMENSIONS as COLUMN_DIMENSIONS } from '../../db/schema/knowledge.js';

describe('knowledge embedding column', () => {
  it('is as wide as the vectors the provider returns', () => {
    expect(COLUMN_DIMENSIONS).toBe(PROVIDER_DIMENSIONS);
  });
});
