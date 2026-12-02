import { http, HttpResponse } from 'msw';
import { server } from './msw';

export type RecordedRequest = {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
  authorization: string | null;
};

export type Reply = (request: RecordedRequest) => unknown;

async function bodyOf(request: Request): Promise<unknown> {
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/json')) return request.json();
  const text = await request.text();
  return text === '' ? null : text;
}

export function recordRequests(reply: Reply = () => ({ ok: true })): RecordedRequest[] {
  const recorded: RecordedRequest[] = [];
  server.use(
    http.all('*/api/*', async ({ request }) => {
      const url = new URL(request.url);
      const entry: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        body: await bodyOf(request),
        authorization: request.headers.get('authorization'),
      };
      recorded.push(entry);
      const result = reply(entry);
      return result instanceof Response ? result : HttpResponse.json(result as Record<string, unknown>);
    }),
  );
  return recorded;
}
