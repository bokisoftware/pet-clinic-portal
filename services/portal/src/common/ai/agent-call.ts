import type { Static, TSchema } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { aiNotWritten, UpstreamError } from '../http/errors.js';
import { parseJson } from './json.js';
import { toPlainText } from './plain-text.js';
import { interpolate, loadPrompt } from './prompt.js';
import type { CompleteRequest, Message, ModelProvider } from './provider.js';

export type AgentCall = {
  prompt: URL;
  vars?: Record<string, string>;
  message: string;
  history?: Message[];
  maxTokens?: number;
  timeoutMs?: number;
};

export type Answered<T> = { value: T; fallback: boolean };

export type JsonAnswer<T extends TSchema> = {
  schema: T;
  sent?: TSchema;
  what: string;
  subject?: string;
};

function nounOf(what: string): string {
  return what.replace(/^an? /, '');
}

function subjectOf(what: string): string {
  return `The ${nounOf(what)}`;
}

function requestOf(call: AgentCall): CompleteRequest {
  const request: CompleteRequest = {
    system: interpolate(loadPrompt(call.prompt), call.vars ?? {}),
    messages: [...(call.history ?? []), { role: 'user', content: call.message }],
  };
  if (call.maxTokens !== undefined) request.maxTokens = call.maxTokens;
  if (call.timeoutMs !== undefined) request.timeoutMs = call.timeoutMs;
  return request;
}

export async function answerJson<T extends TSchema>(
  provider: ModelProvider,
  call: AgentCall,
  answer: JsonAnswer<T>,
): Promise<Answered<Static<T>>> {
  const completion = await provider.complete({ ...requestOf(call), json: answer.sent ?? answer.schema });
  const raw: unknown = completion.json ?? parseJson(completion.text);
  if (!Value.Check(answer.schema, raw))
    throw new UpstreamError(aiNotWritten(answer.subject ?? subjectOf(answer.what)), {
      reason: `${nounOf(answer.what)} does not match the schema`,
    });
  return { value: raw, fallback: completion.fallback === true };
}

export async function completeJson<T extends TSchema>(
  provider: ModelProvider,
  call: AgentCall,
  answer: JsonAnswer<T>,
): Promise<Static<T>> {
  return (await answerJson(provider, call, answer)).value;
}

export async function completeText(provider: ModelProvider, call: AgentCall, what: string): Promise<string> {
  const completion = await provider.complete(requestOf(call));
  const text = toPlainText(completion.text);
  if (!text) throw new UpstreamError(aiNotWritten(subjectOf(what)), { reason: `empty ${what}` });
  return text;
}
