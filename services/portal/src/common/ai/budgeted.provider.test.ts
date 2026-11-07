import { describe, expect, it, vi } from 'vitest';
import type { RequestContext } from '../http/request-context.js';
import { BudgetedProvider, type AiBudget } from './budgeted.provider.js';
import type { ModelProvider } from './provider.js';

function provider(text: string, withRerank: boolean): ModelProvider {
  const base: ModelProvider = {
    name: 'openrouter',
    retrievalMaxDistance: 0.65,
    complete: vi.fn(async () => ({ text, usage: { inputTokens: 1, outputTokens: 1 } })),
    embed: vi.fn(async (texts: string[]) => texts.map(() => [text.length])),
  };
  return withRerank
    ? { ...base, rerankMinScore: -2, rerank: vi.fn(async (_q, docs: string[]) => docs.map(() => 5)) }
    : base;
}

function budget(allowed: boolean): AiBudget {
  return { allow: vi.fn(async () => allowed), spend: vi.fn(async () => undefined) };
}

describe('BudgetedProvider', () => {
  it('uses the real provider for answers and spends the budget while it lasts', async () => {
    const real = provider('real', true);
    const limits = budget(true);
    const context: RequestContext = { demoSessionId: 's', ipGroup: 'g', aiFallback: false };
    const wrapped = new BudgetedProvider(real, provider('fake', false), limits, () => context);
    const answer = await wrapped.complete({ system: '', messages: [] });
    expect(answer.text).toBe('real');
    expect(answer.fallback).toBeUndefined();
    expect(await wrapped.rerank?.('q', ['a'])).toEqual([5]);
    expect(limits.spend).toHaveBeenCalledTimes(1);
    expect(context.aiFallback).toBe(false);
    expect(wrapped.name).toBe('openrouter');
    expect(wrapped.retrievalMaxDistance).toBe(0.65);
    expect(wrapped.rerankMinScore).toBe(-2);
  });

  it('answers from the fallback and flags the request once the budget is spent', async () => {
    const context: RequestContext = { demoSessionId: 's', ipGroup: 'g', aiFallback: false };
    const wrapped = new BudgetedProvider(
      provider('real', true),
      provider('fallback', false),
      budget(false),
      () => context,
    );
    expect(await wrapped.complete({ system: '', messages: [] })).toMatchObject({
      text: 'fallback',
      fallback: true,
    });
    expect(context.aiFallback).toBe(true);
  });

  it('searches the stored knowledge with the model that embedded it, whatever the budget', async () => {
    const limits = budget(false);
    const wrapped = new BudgetedProvider(
      provider('real', true),
      provider('fallback', false),
      limits,
      () => undefined,
    );
    expect(await wrapped.embed(['x'], 'query')).toEqual([[4]]);
    expect(await wrapped.rerank?.('q', ['a', 'b'])).toEqual([5, 5]);
    expect(limits.allow).not.toHaveBeenCalled();
  });

  it('has no reranker when the real provider has none', () => {
    const wrapped = new BudgetedProvider(
      provider('real', false),
      provider('fake', false),
      budget(true),
      () => undefined,
    );
    expect(wrapped.rerank).toBeUndefined();
  });
});
