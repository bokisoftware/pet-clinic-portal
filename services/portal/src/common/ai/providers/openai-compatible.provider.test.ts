import { Type } from '@sinclair/typebox';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseConfig } from '../../config.js';
import { UpstreamError } from '../../http/errors.js';
import type { Usage } from '../provider.js';
import { OpenAiCompatibleProvider } from './openai-compatible.provider.js';

const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'sixteen-characters-long' };
const local = parseConfig({ ...base, AI_PROVIDER: 'openai-compatible' }).ai;
const openRouter = parseConfig({ ...base, AI_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'sk-or' }).ai;

type Call = { url: string; body: Record<string, unknown>; auth: string | null };

function serve(...answers: (object | number | Error)[]) {
  const calls: Call[] = [];
  const queue = [...answers];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({
        url,
        body: JSON.parse(String(init.body)) as Record<string, unknown>,
        auth: new Headers(init.headers).get('authorization'),
      });
      const next = queue.shift();
      if (next instanceof Error) throw next;
      if (typeof next === 'number') return new Response('nope', { status: next });
      return new Response(JSON.stringify(next ?? {}), { status: 200 });
    }),
  );
  return calls;
}

const chat = (content: string, extra: object = {}) => ({
  choices: [{ finish_reason: 'stop', message: { content } }],
  usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.0001 },
  ...extra,
});

describe('OpenAiCompatibleProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('talks to local llama.cpp with its reasoning hint and reranker', async () => {
    const calls = serve(
      chat('hi'),
      { results: [{ index: 1, relevance_score: 2 }] },
      { data: [{ index: 0, embedding: Array(768).fill(0) }] },
    );
    const provider = new OpenAiCompatibleProvider(local);
    expect(provider.name).toBe('openai-compatible');
    expect((await provider.complete({ system: 's', messages: [{ role: 'user', content: 'u' }] })).text).toBe(
      'hi',
    );
    expect(calls[0]?.body).toMatchObject({
      reasoning_effort: 'low',
      chat_template_kwargs: { reasoning_effort: 'low' },
    });
    expect(calls[0]?.body['provider']).toBeUndefined();
    expect(await provider.rerank?.('q', ['a', 'b'])).toEqual([Number.NEGATIVE_INFINITY, 2]);
    await provider.embed(['a'], 'query');
    expect(calls[2]?.body).toEqual({ model: 'embed', input: ['search_query: a'] });
  });

  it('asks OpenRouter for private providers, reports cost, embeds at 768 dimensions and has no reranker', async () => {
    const usage: Usage[] = [];
    const calls = serve(chat('{"ok":true}'), {
      data: [{ index: 0, embedding: Array(768).fill(0.1) }],
      usage: { prompt_tokens: 3, cost: 0.00000006 },
    });
    const provider = new OpenAiCompatibleProvider(openRouter, (event) => usage.push(event));
    expect(provider.name).toBe('openrouter');
    expect(provider.rerank).toBeUndefined();
    const completion = await provider.complete({
      system: 's',
      messages: [{ role: 'user', content: 'u' }],
      json: Type.Object({ ok: Type.Boolean() }),
    });
    expect(completion).toMatchObject({
      json: { ok: true },
      usage: { inputTokens: 10, outputTokens: 5, costUsd: 0.0001 },
    });
    expect(calls[0]).toMatchObject({
      url: 'https://openrouter.ai/api/v1/chat/completions',
      auth: 'Bearer sk-or',
      body: {
        model: 'openai/gpt-oss-120b',
        reasoning: { effort: 'low' },
        provider: { data_collection: 'deny', zdr: true },
        usage: { include: true },
      },
    });
    await provider.embed(['a'], 'document');
    expect(calls[1]?.body).toEqual({ model: 'openai/text-embedding-3-small', input: ['a'], dimensions: 768 });
    expect(usage).toEqual([
      { kind: 'chat', inputTokens: 10, outputTokens: 5, costUsd: 0.0001 },
      { kind: 'embed', inputTokens: 3, outputTokens: 0, costUsd: 0.00000006 },
    ]);
  });

  it('retries once with more room, then gives up; maps failures to upstream errors', async () => {
    serve(chat('', { choices: [{ finish_reason: 'length', message: { content: 'x' } }] }), chat('done'));
    expect((await new OpenAiCompatibleProvider(local).complete({ system: 's', messages: [] })).text).toBe(
      'done',
    );
    serve(chat(''), chat(''));
    await expect(
      new OpenAiCompatibleProvider(local).complete({ system: 's', messages: [] }),
    ).rejects.toBeInstanceOf(UpstreamError);
    serve(503);
    await expect(
      new OpenAiCompatibleProvider(local).complete({ system: 's', messages: [] }),
    ).rejects.toMatchObject({
      message: 'The AI is not available right now. Try again in a minute.',
      context: { status: 503 },
    });
    serve({ choices: 'odd' });
    await expect(
      new OpenAiCompatibleProvider(local).complete({ system: 's', messages: [] }),
    ).rejects.toMatchObject({
      context: { reason: 'provider response does not match the schema' },
    });
    serve(Object.assign(new Error('slow'), { name: 'TimeoutError' }));
    await expect(
      new OpenAiCompatibleProvider(local).complete({ system: 's', messages: [] }),
    ).rejects.toMatchObject({
      context: { reason: 'provider timed out' },
    });
    serve(new Error('refused'));
    await expect(new OpenAiCompatibleProvider(local).embed(['a'], 'query')).rejects.toMatchObject({
      context: { reason: 'provider unreachable' },
    });
    serve({ data: [{ index: 0, embedding: [1, 2] }] });
    await expect(new OpenAiCompatibleProvider(local).embed(['a'], 'query')).rejects.toMatchObject({
      context: { reason: 'embedding vectors have the wrong size' },
    });
    serve({ data: [] });
    await expect(new OpenAiCompatibleProvider(local).embed(['a'], 'query')).rejects.toMatchObject({
      context: { reason: 'embedding count does not match the input' },
    });
    expect(await new OpenAiCompatibleProvider(local).embed([], 'query')).toEqual([]);
    expect(await new OpenAiCompatibleProvider(local).rerank?.('q', [])).toEqual([]);
  });

  it('sends tools and parses tool calls', async () => {
    const calls = serve({
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: '',
            tool_calls: [{ id: 't1', function: { name: 'look', arguments: '{"x":1}' } }],
          },
        },
      ],
    });
    const completion = await new OpenAiCompatibleProvider(local).complete({
      system: 's',
      messages: [
        { role: 'assistant', content: '', toolCalls: [{ id: 'p', name: 'look', arguments: {} }] },
        { role: 'tool', toolCallId: 'p', name: 'look', content: '{}' },
      ],
      tools: [{ name: 'look', description: 'd', parameters: Type.Object({}) }],
    });
    expect(completion.toolCalls).toEqual([{ id: 't1', name: 'look', arguments: { x: 1 } }]);
    expect(calls[0]?.body['tools']).toHaveLength(1);
  });
});
