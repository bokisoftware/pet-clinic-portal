import { screen, within, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { adminClinics, articles, demoClinic, northPaws } from '../../../../test-utils/admin-fixtures';
import { adminUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { KnowledgePage } from './KnowledgePage';
import { handleListAllClinics, handleListKnowledgeArticles } from '../../../../api/generated/portal/msw.gen';

function titles() {
  return screen.getAllByTestId('article-title').map((node) => node.textContent);
}

function renderPage(route = '/admin/knowledge') {
  return renderRoute(<KnowledgePage />, { path: '/admin/knowledge', route });
}

describe('KnowledgePage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setPhone(false);
    setSession('tok', adminUser);
    server.use(
      handleListKnowledgeArticles(() => HttpResponse.json(articles)),
      handleListAllClinics(() => HttpResponse.json([...adminClinics, demoClinic])),
    );
  });
  afterEach(() => {
    server.resetHandlers();
    clearSession();
  });

  it('lists articles with scope, species and whether they are searchable', async () => {
    renderPage();
    await screen.findAllByTestId('article-item');
    expect(titles()).toEqual(['North Paws parking', 'Vaccination schedule for puppies']);
    const [parking, puppies] = screen.getAllByTestId('article-item');
    expect(await within(parking!).findByText('North Paws')).toBeInTheDocument();
    expect(parking).toHaveTextContent('All species');
    expect(within(parking!).getByTestId('article-status')).toHaveTextContent('draft');
    expect(within(parking!).getByTestId('article-not-indexed')).toBeInTheDocument();
    expect(puppies).toHaveTextContent('Global');
    expect(within(puppies!).getByTestId('article-status')).toHaveTextContent('published');
    expect(within(puppies!).queryByTestId('article-not-indexed')).not.toBeInTheDocument();
  });

  it('links new and existing articles to the editor', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('article-item');
    expect(screen.getByTestId('create-article-button')).toHaveAttribute('href', '/admin/knowledge/new');
    await user.click(screen.getAllByTestId('article-title')[1]!);
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/admin/knowledge/${toShortId(articles[0]!.id)}`,
    );
  });

  it('filters by scope and publication status', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('article-item');
    await user.click(screen.getByTestId('scope-filter'));
    expect(screen.queryByRole('menuitem', { name: demoClinic.name })).not.toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Global' }));
    expect(titles()).toEqual(['Vaccination schedule for puppies']);
    await user.click(screen.getByTestId('scope-filter'));
    await user.click(screen.getByRole('menuitem', { name: northPaws.name }));
    expect(titles()).toEqual(['North Paws parking']);
    expect(screen.getByTestId('location')).toHaveTextContent(`scope=${toShortId(northPaws.id)}`);
    await user.click(screen.getByTestId('status-filter'));
    await user.click(screen.getByRole('menuitem', { name: 'Published' }));
    expect(screen.getByTestId('articles-table-empty')).toHaveTextContent('No articles match.');
  });

  it('searches titles', async () => {
    const { user } = renderPage();
    await screen.findAllByTestId('article-item');
    await user.type(screen.getByRole('textbox', { name: 'Search titles' }), 'vaccin');
    await waitFor(() => expect(titles()).toEqual(['Vaccination schedule for puppies']));
  });

  it('says there are no articles yet', async () => {
    server.use(handleListKnowledgeArticles(() => HttpResponse.json([])));
    renderPage();
    expect(await screen.findByTestId('articles-table-empty')).toHaveTextContent('No articles yet.');
  });

  it('shows an error when articles cannot be loaded', async () => {
    server.use(
      handleListKnowledgeArticles(() =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText('Articles could not be loaded.')).toBeInTheDocument();
  });

  it('shows article cards on a phone', async () => {
    setPhone(true);
    renderPage();
    const cards = await screen.findAllByTestId('article-item');
    expect(cards[1]).toHaveTextContent('Global · dog');
    expect(cards[1]).toHaveTextContent('published');
  });
});
