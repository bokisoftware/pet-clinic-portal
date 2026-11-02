import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestContext = { demoSessionId: string | null; ipGroup: string; aiFallback: boolean };

const storage = new AsyncLocalStorage<RequestContext>();

export function runInContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function currentContext(): RequestContext | undefined {
  return storage.getStore();
}
