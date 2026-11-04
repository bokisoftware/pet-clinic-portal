import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CreateKnowledgeArticleBody, KnowledgeArticle } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { adminClinics, articles, demoClinic, northPaws } from '../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { ArticleEditorPage } from './ArticleEditorPage';
import {
  handleCreateKnowledgeArticle,
  handleDraftKnowledgeArticle,
  handleListAllClinics,
  handleListKnowledgeArticles,
  handleUpdateKnowledgeArticle,
} from '../../../../api/generated/portal/msw.gen';

const puppies = articles[0]!;
const parking = articles[1]!;

const createdArticle: KnowledgeArticle = {
  ...puppies,
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0009',
  title: 'Cat dental care',
  body: 'Brush weekly.',
  species: ['cat'],
  clinicId: northPaws.id,
  published: false,
};

function renderEditor(articleParam: string) {
  return renderRoute(<ArticleEditorPage />, {
    path: '/admin/knowledge/:articleId',
    route: `/admin/knowledge/${articleParam}`,
    userOptions: { delay: null },
  });
}

describe('ArticleEditorPage', () => {
  let stored: KnowledgeArticle[] = [];
  let created: CreateKnowledgeArticleBody[] = [];
  let patched: { id: string; body: Partial<CreateKnowledgeArticleBody> }[] = [];
  let drafts: { title: string; species?: string[] }[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    stored = [...articles];
    created = [];
    patched = [];
    drafts = [];
    setSession('tok', adminUser);
    server.use(
      handleListKnowledgeArticles(() => HttpResponse.json(stored)),
      handleListAllClinics(() => HttpResponse.json([...adminClinics, demoClinic])),
      handleCreateKnowledgeArticle(async ({ request }) => {
        created.push((await request.json()) as CreateKnowledgeArticleBody);
        stored = [...stored, createdArticle];
        return HttpResponse.json(createdArticle, { status: 201 });
      }),
      handleUpdateKnowledgeArticle(async ({ request, params }) => {
        const body = (await request.json()) as Partial<CreateKnowledgeArticleBody>;
        patched.push({ id: String(params['id']), body });
        stored = stored.map((a) => (a.id === params['id'] ? { ...a, ...body } : a));
        return HttpResponse.json(stored.find((a) => a.id === params['id']));
      }),
      handleDraftKnowledgeArticle(async ({ request }) => {
        const body = (await request.json()) as { title: string; species?: string[] };
        drafts.push(body);
        return HttpResponse.json({ body: `Draft about ${body.title}.\n\n- point one\n- point two` });
      }),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('requires a title and body before creating', async () => {
    const { user } = renderEditor('new');
    const save = await screen.findByTestId('save-article-button');
    expect(save).toHaveTextContent('Create article');
    expect(screen.getByRole('heading', { name: 'New article' })).toBeInTheDocument();
    await user.click(save);
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Body is required')).toBeInTheDocument();
    expect(created).toEqual([]);
  });

  it('creates an article with scope, species and publication and opens it without asking to leave', async () => {
    const { user } = renderEditor('new');
    await user.type(await screen.findByTestId('article-title-input'), '  Cat dental care ');
    await user.type(screen.getByTestId('article-body-input'), 'Brush weekly.');
    expect(screen.queryByRole('option', { name: demoClinic.name })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByTestId('article-clinic-select'), northPaws.id);
    await user.type(screen.getByTestId('article-species-input'), 'Cat{Enter}');
    await user.click(screen.getByTestId('article-published-switch').querySelector('input')!);
    await user.click(screen.getByTestId('save-article-button'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        `/admin/knowledge/${toShortId(createdArticle.id)}`,
      ),
    );
    expect(created).toEqual([
      {
        clinicId: northPaws.id,
        title: 'Cat dental care',
        body: 'Brush weekly.',
        species: ['cat'],
        published: false,
      },
    ]);
    expect(screen.queryByText('Leave without saving?')).not.toBeInTheDocument();
    expect(await screen.findByText('Article created')).toBeInTheDocument();
  });

  it('loads an existing article and saves only after a change', async () => {
    const { user } = renderEditor(toShortId(puppies.id));
    const title = await screen.findByTestId('article-title-input');
    await waitFor(() => expect(title).toHaveValue(puppies.title));
    expect(screen.getByTestId('article-indexed')).toHaveTextContent('searchable');
    const save = screen.getByTestId('save-article-button');
    expect(save).toBeDisabled();
    await user.type(screen.getByTestId('article-body-input'), '\n\nBoosters yearly.');
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() => expect(patched).toHaveLength(1));
    expect(patched[0]).toEqual({
      id: puppies.id,
      body: {
        clinicId: null,
        title: puppies.title,
        body: `${puppies.body}\n\nBoosters yearly.`,
        species: ['dog'],
        published: true,
      },
    });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('save-article-button')).toBeDisabled());
  });

  it('shows a draft article that is not searchable yet', async () => {
    renderEditor(toShortId(parking.id));
    expect(await screen.findByTestId('article-not-indexed')).toHaveTextContent('not searchable');
    await waitFor(() => expect(screen.getByTestId('article-clinic-select')).toHaveValue(northPaws.id));
  });

  it('says so when the article does not exist', async () => {
    renderEditor(toShortId('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa0404'));
    expect(await screen.findByText('No article with this id.')).toBeInTheDocument();
    expect(screen.queryByTestId('save-article-button')).not.toBeInTheDocument();
  });

  it('previews paragraphs and bullet lists', async () => {
    const { user } = renderEditor(toShortId(puppies.id));
    await waitFor(() => expect(screen.getByTestId('article-title-input')).toHaveValue(puppies.title));
    await user.click(screen.getByTestId('body-preview-toggle'));
    const preview = screen.getByTestId('article-preview');
    expect(within(preview).getByText('Puppies need a series of shots.')).toBeInTheDocument();
    expect(
      within(preview)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['6 weeks: DHPP', '10 weeks: DHPP']);
    await user.click(screen.getByTestId('body-write-toggle'));
    expect(screen.getByTestId('article-body-input')).toBeInTheDocument();
  });

  it('has nothing to preview for an empty body', async () => {
    const { user } = renderEditor('new');
    await user.click(await screen.findByTestId('body-preview-toggle'));
    expect(screen.getByText('Nothing to preview.')).toBeInTheDocument();
  });

  it('drafts an empty body with AI straight away once there is a title', async () => {
    const { user } = renderEditor('new');
    const draft = await screen.findByTestId('draft-article-button');
    expect(draft).toBeDisabled();
    await user.type(screen.getByTestId('article-title-input'), 'Rabbit diet');
    await user.click(draft);
    await waitFor(() =>
      expect(screen.getByTestId('article-body-input')).toHaveValue(
        'Draft about Rabbit diet.\n\n- point one\n- point two',
      ),
    );
    expect(drafts).toEqual([{ title: 'Rabbit diet', species: [] }]);
  });

  it('asks before replacing an existing body with an AI draft', async () => {
    const { user } = renderEditor(toShortId(puppies.id));
    await waitFor(() => expect(screen.getByTestId('article-title-input')).toHaveValue(puppies.title));
    await user.click(screen.getByTestId('draft-article-button'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Replace the body with an AI draft?');
    await user.click(within(dialog).getByTestId('cancel-button'));
    expect(drafts).toEqual([]);
    await user.click(screen.getByTestId('draft-article-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(drafts).toEqual([{ title: puppies.title, species: ['dog'] }]));
    await waitFor(() =>
      expect(screen.getByTestId('article-body-input')).toHaveValue(
        `Draft about ${puppies.title}.\n\n- point one\n- point two`,
      ),
    );
    expect(screen.getByTestId('save-article-button')).toBeEnabled();
  });

  it('shows why an AI draft failed', async () => {
    server.use(
      handleDraftKnowledgeArticle(() =>
        HttpResponse.json({ error: { code: 'LLM_DOWN', message: 'The writer is offline' } }, { status: 503 }),
      ),
    );
    const { user } = renderEditor('new');
    await user.type(await screen.findByTestId('article-title-input'), 'Rabbit diet');
    await user.click(screen.getByTestId('draft-article-button'));
    expect(await screen.findByTestId('draft-article-error')).toHaveTextContent('The writer is offline');
  });

  it('puts server field errors on the field and other errors in an alert', async () => {
    server.use(
      handleCreateKnowledgeArticle(() =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION',
              message: 'Invalid',
              details: [{ path: 'title', message: 'Title already used' }],
            },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderEditor('new');
    await user.type(await screen.findByTestId('article-title-input'), 'Dup');
    await user.type(screen.getByTestId('article-body-input'), 'Text');
    await user.click(screen.getByTestId('save-article-button'));
    expect(await screen.findByText('Title already used')).toBeInTheDocument();

    server.use(
      handleCreateKnowledgeArticle(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Database down' } }, { status: 500 }),
      ),
    );
    await user.click(screen.getByTestId('save-article-button'));
    expect(await screen.findByTestId('article-form-error')).toHaveTextContent('Database down');
  });

  it('asks before leaving with unsaved changes; stay keeps the edit, leave navigates', async () => {
    const { user } = renderEditor(toShortId(puppies.id));
    await waitFor(() => expect(screen.getByTestId('article-title-input')).toHaveValue(puppies.title));
    await user.type(screen.getByTestId('article-title-input'), ' 2026');
    expect(screen.getByRole('heading', { name: `${puppies.title} 2026` })).toBeInTheDocument();
    await user.click(screen.getByTestId('back-to-knowledge-link'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Leave without saving?');
    await user.click(within(dialog).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByText('Leave without saving?')).not.toBeInTheDocument());
    expect(screen.getByTestId('article-title-input')).toHaveValue(`${puppies.title} 2026`);
    await user.click(screen.getByTestId('back-to-knowledge-link'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/admin\/knowledge$/));
  });

  it('shows an error when the articles cannot be loaded', async () => {
    server.use(
      handleListKnowledgeArticles(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    renderEditor(toShortId(puppies.id));
    expect(await screen.findByText('The article could not be loaded.')).toBeInTheDocument();
  });
});
