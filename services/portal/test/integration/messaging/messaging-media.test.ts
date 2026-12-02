import type { FastifyInstance } from 'fastify';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll } from '../../helpers/seed.js';

const MAX_THREAD = '00000000-0000-4000-8000-000900000001';
const ROCKY_THREAD = '00000000-0000-4000-8000-000900000003';

type Message = { id: string; body: string; attachment: { id: string; width: number; height: number } | null };
type Detail = { messages: Message[]; otherReadAt: string | null };

function multipart(data: Buffer, type = 'image/jpeg') {
  const boundary = `----pp${Date.now()}`;
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="photo"\r\nContent-Type: ${type}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([head, data, tail]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

describe('messaging: photos, read receipts, events and who may see what', () => {
  let app: FastifyInstance;
  let photo: Buffer;

  beforeAll(async () => {
    app = await buildTestApp();
    photo = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#7a5' } })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'secret-camera' } })
      .toBuffer();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const get = (user: string, url: string) =>
    app.inject({ method: 'GET', url, headers: authHeader(app, user) });
  const sendPhoto = (user: string, thread: string, data: Buffer, type?: string) => {
    const body = multipart(data, type);
    return app.inject({
      method: 'POST',
      url: `/api/v1/conversations/${thread}/images`,
      headers: { ...authHeader(app, user), ...body.headers },
      payload: body.payload,
    });
  };

  it('re-encodes a photo without its metadata and serves it only to the thread', async () => {
    const sent = await sendPhoto('miaWalker', MAX_THREAD, photo);
    expect(sent.statusCode).toBe(201);
    const last = sent.json<Message[]>().at(-1);
    expect(last?.attachment).toMatchObject({ width: 1600, height: 800 });
    const url = `/api/v1/conversations/${MAX_THREAD}/attachments/${last?.attachment?.id}`;

    const image = await get('benCarter', url);
    expect(image.statusCode).toBe(200);
    expect(image.headers['content-type']).toBe('image/webp');
    expect(image.rawPayload.includes(Buffer.from('secret-camera'))).toBe(false);
    expect((await sharp(image.rawPayload).metadata()).exif).toBeUndefined();

    expect((await get('miaWalker', url)).statusCode).toBe(200);
    expect((await get('samRiversNorth', url)).statusCode).toBe(404);
    expect((await get('williamClark', url)).statusCode).toBe(404);
    expect((await get('admin', url)).statusCode).toBe(403);
  });

  it('refuses files that are not images', async () => {
    const res = await sendPhoto(
      'miaWalker',
      MAX_THREAD,
      Buffer.from('%PDF-1.7 not an image at all'),
      'application/pdf',
    );
    expect(res.statusCode).toBe(400);
  });

  it("keeps owners out of other owners' threads and vets out of other clinics' threads", async () => {
    expect((await get('samRiversNorth', `/api/v1/conversations/${MAX_THREAD}`)).statusCode).toBe(404);
    expect((await get('williamClark', `/api/v1/conversations/${MAX_THREAD}`)).statusCode).toBe(404);
    expect((await get('benCarter', `/api/v1/conversations/${ROCKY_THREAD}`)).statusCode).toBe(404);
    expect((await sendPhoto('noahReed', MAX_THREAD, photo)).statusCode).toBe(404);
    const reply = await app.inject({
      method: 'POST',
      url: `/api/v1/conversations/${MAX_THREAD}/messages`,
      headers: authHeader(app, 'williamClark'),
      payload: { body: 'hello from another clinic' },
    });
    expect(reply.statusCode).toBe(404);
  });

  it('shows the sender when the other side has read the thread', async () => {
    const before = (await get('miaWalker', `/api/v1/conversations/${MAX_THREAD}`)).json<Detail>();
    const seededVetRead = before.otherReadAt;
    expect(seededVetRead).not.toBeNull();
    await app.inject({
      method: 'POST',
      url: `/api/v1/conversations/${MAX_THREAD}/read`,
      headers: authHeader(app, 'benCarter'),
    });
    const after = (await get('miaWalker', `/api/v1/conversations/${MAX_THREAD}`)).json<Detail>();
    expect(Date.parse(after.otherReadAt ?? '')).toBeGreaterThan(Date.parse(seededVetRead ?? ''));
    const vetView = (await get('benCarter', `/api/v1/conversations/${MAX_THREAD}`)).json<Detail>();
    expect(vetView.otherReadAt).not.toBeNull();
  });

  it('writes message.sent to the outbox with ids and the length, never the text', async () => {
    await app.inject({
      method: 'POST',
      url: `/api/v1/conversations/${MAX_THREAD}/messages`,
      headers: authHeader(app, 'benCarter'),
      payload: { body: 'Private clinical detail' },
    });
    const events = await app.deps.db.select().from(schema.outboxEvents);
    const sent = events.filter((e) => e.envelope.type === 'petportal.message.sent.v1');
    const latest = sent.at(-1);
    expect(latest?.topic).toBe('petportal.messages');
    expect(latest?.envelope.data).toMatchObject({ conversationId: MAX_THREAD, fromClinic: true, length: 23 });
    expect(JSON.stringify(latest?.envelope)).not.toContain('Private clinical detail');
  });
});
