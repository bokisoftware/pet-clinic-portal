import { describe, expect, it } from 'vitest';
import type { KnowledgeArticle } from '../../../../api/generated';
import { bodyBlocks } from '../../../../lib/articleBody';
import { articleViewOf, toArticleInput } from './ArticleEditorPage.helpers';

describe('article form mapping', () => {
  it('maps an empty clinic to global and species to a lowercase list or null', () => {
    expect(
      toArticleInput({
        clinicId: '',
        title: ' T ',
        body: ' b ',
        species: [' Dog', 'CAT', 'dog'],
        published: true,
      }),
    ).toEqual({ clinicId: null, title: 'T', body: 'b', species: ['dog', 'cat'], published: true });
    expect(
      toArticleInput({ clinicId: 'c1', title: 'T', body: 'b', species: [], published: false }).species,
    ).toBeNull();
  });
});

describe('article preview', () => {
  it('splits paragraphs on blank lines and joins wrapped lines', () => {
    expect(bodyBlocks('One\ntwo\n\n\nThree')).toEqual([
      { kind: 'paragraph', text: 'One two' },
      { kind: 'paragraph', text: 'Three' },
    ]);
  });

  it('turns a block of dashed lines into a list', () => {
    expect(bodyBlocks('- a\n- b')).toEqual([{ kind: 'list', items: ['a', 'b'] }]);
  });
});

describe('article page state', () => {
  const article = { id: '0b8f6c1e-5a4d-4f8e-9c2a-3d7e1f6a2b90' } as KnowledgeArticle;
  const load = { articles: [article], loaded: true, fetching: false, failed: false, clinicsPending: false };

  it('opens a new article or a found one once clinics are in', () => {
    expect(articleViewOf('new', load)).toEqual({ state: 'ready', article: undefined });
    expect(articleViewOf(article.id, load)).toEqual({ state: 'ready', article });
    expect(articleViewOf(article.id, { ...load, clinicsPending: true })).toEqual({
      state: 'loading',
      isNew: false,
    });
  });

  it('tells a failed load from an unknown id', () => {
    expect(articleViewOf('new', { ...load, loaded: false, failed: true })).toEqual({
      state: 'failed',
      isNew: true,
    });
    expect(articleViewOf('1f2e3d4c-5b6a-4987-8a6b-5c4d3e2f1a0b', load)).toEqual({
      state: 'missing',
      isNew: false,
    });
  });
});
