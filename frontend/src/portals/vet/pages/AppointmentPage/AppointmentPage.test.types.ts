import type { HttpResponseResolver } from 'msw';
export type PostedAction = { action: string; body: unknown };

export type ResolverInfo = Pick<Parameters<HttpResponseResolver>[0], 'request'>;
