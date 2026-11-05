import { describe, expect, it } from 'vitest';
import { bodyBlocks, toArticleInput } from './ArticleEditorPage.helpers';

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
