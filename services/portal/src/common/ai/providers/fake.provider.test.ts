import { describe, expect, it } from 'vitest';
import { EMBEDDING_DIMENSIONS } from '../provider.js';
import { fakeEmbedding, FakeProvider } from './fake.provider.js';

function cosine(a: number[], b: number[]): number {
  return a.reduce((acc, x, i) => acc + x * (b[i] ?? 0), 0);
}

describe('FakeProvider', () => {
  it('embeds deterministically into the configured number of normalised dimensions, and related texts land closer', () => {
    const a = fakeEmbedding("Dry your dog's ears after swimming");
    const b = fakeEmbedding("Dry your dog's ears after swimming");
    const c = fakeEmbedding('Dog ears: dry them after a swim');
    const d = fakeEmbedding('Quarterly tax filing deadlines for small businesses');
    expect(a).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(a).toEqual(b);
    expect(Math.abs(cosine(a, a) - 1)).toBeLessThan(1e-9);
    expect(cosine(a, c)).toBeGreaterThan(cosine(a, d));
  });

  it('answers an agent from its script and any other agent with a placeholder', async () => {
    const provider = new FakeProvider({ greeter: (input) => ({ text: `Hello ${String(input['name'])}` }) });
    const greeting = await provider.complete({
      system: '# agent: greeter',
      messages: [{ role: 'user', content: JSON.stringify({ name: 'Max' }) }],
    });
    expect(greeting).toMatchObject({ text: 'Hello Max', usage: { inputTokens: 100, outputTokens: 50 } });
    const unknown = await provider.complete({ system: '# agent: other', messages: [] });
    expect(unknown.text).toBe('This demo has used all its AI requests.');
  });
});
