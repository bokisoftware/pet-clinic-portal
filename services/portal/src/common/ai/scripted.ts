import { isRecord, parseJson } from './json.js';
import type { CompleteRequest, Completion } from './provider.js';

export type ScriptedReply = Omit<Completion, 'usage'>;
export type ScriptedAnswer = (input: Record<string, unknown>, request: CompleteRequest) => ScriptedReply;
export type ScriptBook = Readonly<Record<string, ScriptedAnswer>>;

export function agentOf(system: string): string {
  const match = /^#\s*agent:\s*([a-z-]+)/im.exec(system);
  return match?.[1] ?? 'unknown';
}

export function lastUserMessage(request: CompleteRequest): string {
  for (let index = request.messages.length - 1; index >= 0; index--) {
    const message = request.messages[index];
    if (message && message.role === 'user') return message.content;
  }
  return '';
}

export function inputOf(request: CompleteRequest): Record<string, unknown> {
  const value = parseJson(lastUserMessage(request));
  return isRecord(value) ? value : {};
}

export function jsonReply(json: unknown): ScriptedReply {
  return { text: JSON.stringify(json), json };
}

export function textOf(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function recordsOf(value: unknown): Record<string, unknown>[] {
  return listOf(value).filter(isRecord);
}
