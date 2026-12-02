import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

const LETTER_RECORDS = [
  { kind: 'weight', occurredAt: '2025-03-12', data: { kg: 11.9 } },
  { kind: 'weight', occurredAt: '2025-06-02', data: { kg: 12.1 } },
  { kind: 'vaccination', occurredAt: '2025-03-12', data: { vaccine: 'DHPP', nextDueAt: '2026-03-12' } },
  { kind: 'vaccination', occurredAt: '2025-04-02', data: { vaccine: 'Rabies', nextDueAt: '2028-04-02' } },
  {
    kind: 'visit',
    occurredAt: '2025-06-02',
    data: {
      diagnosis: 'Otitis externa, left ear',
      medications: [{ name: 'Otomax ear drops', dosage: '5 drops twice daily', durationDays: 7 }],
    },
  },
  {
    kind: 'lab',
    occurredAt: '2025-06-02',
    data: { test: 'Total T4', result: '2.1', unit: 'µg/dL', referenceRange: '1.0–4.0', flag: 'normal' },
  },
  { kind: 'weight', occurredAt: '2019-01-01', data: { kg: 9 } },
];

type ChatRequest = { messages?: { role?: string; content?: string }[] };

function answerFor(request: ChatRequest): unknown {
  const user = request.messages?.find((message) => message.role === 'user')?.content ?? '';
  if (/Hillside Animal Hospital/.test(user) && /Biscuit/.test(user)) return { records: LETTER_RECORDS };
  return { records: [] };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<ChatRequest> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk as Uint8Array));
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as ChatRequest;
  } catch {
    return {};
  }
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { status: 'ok' });
  if (req.method !== 'POST' || !req.url?.endsWith('/chat/completions')) return send(res, 404, {});
  void readJson(req).then((body) =>
    send(res, 200, {
      id: 'stub',
      object: 'chat.completion',
      model: 'stub',
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: JSON.stringify(answerFor(body)) },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    }),
  );
});

server.listen(Number(process.env['PORT'] ?? 8080), '0.0.0.0');
process.on('SIGTERM', () => server.close(() => process.exit(0)));
