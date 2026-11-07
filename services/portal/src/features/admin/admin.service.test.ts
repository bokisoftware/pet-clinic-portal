import { recordingLogger } from '../../../test/fakes/logger.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeKnowledgeRepository } from '../../../test/fakes/knowledge.repository.js';
import { FakeOwnersRepository } from '../../../test/fakes/owners.repository.js';
import { FakePetsRepository } from '../../../test/fakes/pets.repository.js';
import { FakeUsersRepository } from '../../../test/fakes/users.repository.js';
import { EMBEDDING_DIMENSIONS } from '../../common/ai/provider.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import { NotFoundError, ValidationError } from '../../common/http/errors.js';
import { AdminService } from './admin.service.js';

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const longBody = Array.from({ length: 6 }, (_paragraph, paragraph) =>
  Array.from({ length: 120 }, (_word, word) => `care${paragraph}word${word}`).join(' '),
).join('\n\n');

describe('AdminService knowledge', () => {
  let clinics: FakeClinicsRepository;
  let knowledge: FakeKnowledgeRepository;
  let service: AdminService;
  let clinicId: string;

  beforeEach(async () => {
    clinics = new FakeClinicsRepository();
    knowledge = new FakeKnowledgeRepository();
    const users = new FakeUsersRepository();
    const owners = new FakeOwnersRepository(users);
    service = new AdminService({
      clinics,
      appointments: new FakeAppointmentsRepository(),
      pets: new FakePetsRepository(owners, users),
      knowledge,
      provider: new RecordingProvider(),
      clock: new FakeClock(new Date('2026-10-30T10:00:00.000Z')),
    });
    clinicId = (
      await clinics.create({ slug: 'a', name: 'A', address: '', timezone: 'UTC', openingHours: closed })
    ).id;
  });

  it('creating an article chunks and embeds it with the provider', async () => {
    const r = await service.createArticle({
      clinicId,
      title: ' Ears ',
      body: longBody,
      species: ['dog'],
      published: true,
    });
    expect(r.article.title).toBe('Ears');
    expect(r.chunkCount).toBeGreaterThanOrEqual(2);
    expect(knowledge.chunks.get(r.article.id)?.[0]?.embedding).toHaveLength(EMBEDDING_DIMENSIONS);
  });

  it('saves the article without chunks when the embedding model is down', async () => {
    const down = new RecordingProvider();
    down.embed = async () => Promise.reject(new Error('embedding server down'));
    const log = recordingLogger();
    const offline = new AdminService({
      clinics,
      appointments: new FakeAppointmentsRepository(),
      pets: new FakePetsRepository(
        new FakeOwnersRepository(new FakeUsersRepository()),
        new FakeUsersRepository(),
      ),
      knowledge,
      provider: down,
      clock: new FakeClock(new Date('2026-10-30T10:00:00.000Z')),
      log,
    });
    const r = await offline.createArticle({ title: 'Ears', body: longBody, published: true });
    expect(r.chunkCount).toBe(0);
    expect(log.warnings).toEqual([
      { fields: { err: 'embedding server down' }, message: 'article saved without embeddings' },
    ]);
    expect((await service.listArticles()).find((row) => row.article.id === r.article.id)?.chunkCount).toBe(0);
  });

  it('a global article has no clinic; an unknown clinic is a ValidationError', async () => {
    const r = await service.createArticle({ title: 'Global', body: 'Short body.' });
    expect(r.article.clinicId).toBeNull();
    expect(r.article.published).toBe(false);
    await expect(
      service.createArticle({ clinicId: '00000000-0000-4000-8000-000000000000', title: 'x', body: 'y' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('updating the body re-embeds; updating only the title keeps the chunks', async () => {
    const r = await service.createArticle({ title: 'T', body: 'One paragraph.' });
    expect(r.chunkCount).toBe(1);
    const renamed = await service.updateArticle(r.article.id, { title: 'T2' });
    expect(renamed.chunkCount).toBe(1);
    const rewritten = await service.updateArticle(r.article.id, { body: longBody });
    expect(rewritten.chunkCount).toBeGreaterThanOrEqual(2);
    await expect(
      service.updateArticle('00000000-0000-4000-8000-000000000000', { title: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lists articles with chunk counts', async () => {
    await service.createArticle({ title: 'B', body: 'b' });
    await service.createArticle({ title: 'A', body: 'a' });
    expect((await service.listArticles()).map((r) => r.article.title)).toEqual(['A', 'B']);
  });
});
