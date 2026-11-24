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
import { ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { AdminService } from './admin.service.js';

const admin = { sub: '00000000-0000-4000-8000-0000000000ad', role: 'admin' as const };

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
    const r = await service.createArticle(admin, {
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
    const r = await offline.createArticle(admin, { title: 'Ears', body: longBody, published: true });
    expect(r.chunkCount).toBe(0);
    expect(log.warnings).toEqual([
      { fields: { err: 'embedding server down' }, message: 'article saved without embeddings' },
    ]);
    expect(
      (await service.listArticles(admin)).find((row) => row.article.id === r.article.id)?.chunkCount,
    ).toBe(0);
  });

  it('a global article has no clinic; an unknown clinic is a ValidationError', async () => {
    const r = await service.createArticle(admin, { title: 'Global', body: 'Short body.' });
    expect(r.article.clinicId).toBeNull();
    expect(r.article.published).toBe(false);
    await expect(
      service.createArticle(admin, {
        clinicId: '00000000-0000-4000-8000-000000000000',
        title: 'x',
        body: 'y',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('updating the body re-embeds; updating only the title keeps the chunks', async () => {
    const r = await service.createArticle(admin, { title: 'T', body: 'One paragraph.' });
    expect(r.chunkCount).toBe(1);
    const renamed = await service.updateArticle(admin, r.article.id, { title: 'T2' });
    expect(renamed.chunkCount).toBe(1);
    const rewritten = await service.updateArticle(admin, r.article.id, { body: longBody });
    expect(rewritten.chunkCount).toBeGreaterThanOrEqual(2);
    await expect(
      service.updateArticle(admin, '00000000-0000-4000-8000-000000000000', { title: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('lists articles with chunk counts', async () => {
    await service.createArticle(admin, { title: 'B', body: 'b' });
    await service.createArticle(admin, { title: 'A', body: 'a' });
    expect((await service.listArticles(admin)).map((r) => r.article.title)).toEqual(['A', 'B']);
  });

  describe('a demo admin', () => {
    let otherId: string;
    const demoAdmin = () => ({ sub: 'demo-manager', role: 'admin' as const, clinicId, demo: 'session' });

    beforeEach(async () => {
      otherId = (
        await clinics.create({ slug: 'b', name: 'B', address: '', timezone: 'UTC', openingHours: closed })
      ).id;
    });

    it('lists only its own clinic', async () => {
      expect((await service.listClinics(admin)).map((c) => c.id).sort()).toEqual([clinicId, otherId].sort());
      expect((await service.listClinics(demoAdmin())).map((c) => c.id)).toEqual([clinicId]);
    });

    it('reads published shared and own-clinic articles but cannot save any', async () => {
      await service.createArticle(admin, { title: 'Shared', body: 'x', published: true });
      await service.createArticle(admin, { title: 'Shared draft', body: 'x' });
      await service.createArticle(admin, { clinicId, title: 'Own', body: 'x' });
      const other = await service.createArticle(admin, { clinicId: otherId, title: 'Other', body: 'x' });
      expect((await service.listArticles(demoAdmin())).map((r) => r.article.title)).toEqual([
        'Own',
        'Shared',
      ]);
      await expect(service.createArticle(demoAdmin(), { title: 'New', body: 'x' })).rejects.toThrow(
        new ForbiddenError('Not available in the demo.'),
      );
      await expect(
        service.updateArticle(demoAdmin(), other.article.id, { published: false }),
      ).rejects.toBeInstanceOf(ForbiddenError);
    });

    it('asks questions about its own clinic only', async () => {
      await expect(service.ask(demoAdmin(), 'How many visits?', otherId)).rejects.toBeInstanceOf(
        NotFoundError,
      );
      await expect(service.ask(demoAdmin(), 'How many visits?')).resolves.toMatchObject({
        answer: expect.any(String),
      });
    });
  });
});
