import { expect, request } from '@playwright/test';

export const MAILPIT_URL = process.env['MAILPIT_URL'] ?? 'http://localhost:8025';

export type CaughtEmail = {
  id: string;
  fromName: string;
  fromAddress: string;
  to: string[];
  subject: string;
  html: string;
};

type SearchResult = { messages: { ID: string; Subject: string }[] };

type Message = {
  ID: string;
  From: { Name: string; Address: string };
  To: { Address: string }[];
  Subject: string;
  HTML: string;
};

export async function waitForEmail(to: string, subject: string, timeout: number): Promise<CaughtEmail> {
  const mailpit = await request.newContext({ baseURL: MAILPIT_URL });
  try {
    let id = '';
    await expect
      .poll(
        async () => {
          const res = await mailpit.get('/api/v1/search', { params: { query: `to:"${to}"` } });
          if (!res.ok()) return '';
          id = ((await res.json()) as SearchResult).messages.find((m) => m.Subject === subject)?.ID ?? '';
          return id;
        },
        { message: `the email "${subject}" to ${to} reaches Mailpit`, timeout },
      )
      .not.toBe('');
    const res = await mailpit.get(`/api/v1/message/${id}`);
    expect(res.ok(), 'Mailpit returns the message').toBe(true);
    const message = (await res.json()) as Message;
    return {
      id: message.ID,
      fromName: message.From.Name,
      fromAddress: message.From.Address,
      to: message.To.map((recipient) => recipient.Address),
      subject: message.Subject,
      html: message.HTML,
    };
  } finally {
    await mailpit.dispose();
  }
}

function decode(value: string): string {
  return value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

export function linkIn(html: string, label: string): string {
  for (const match of html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g))
    if (decode(match[2] ?? '').trim() === label) return decode(match[1] ?? '');
  throw new Error(`no link "${label}" in the email`);
}

export function openPixelIn(html: string): string {
  const match = /<img\s[^>]*src="([^"]+\/t\/o\/[^"]+)"/.exec(html);
  if (!match?.[1]) throw new Error('no open pixel in the email');
  return decode(match[1]);
}
