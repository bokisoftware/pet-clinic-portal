import type { CreateKnowledgeArticleBody, KnowledgeArticle } from '../../../../api/generated/portal';

export const SPECIES = ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'] as const;

export type ArticleFormValues = {
  clinicId: string;
  title: string;
  body: string;
  species: string[];
  published: boolean;
};

export function articleValuesOf(article: KnowledgeArticle | undefined): ArticleFormValues {
  return {
    clinicId: article?.clinicId ?? '',
    title: article?.title ?? '',
    body: article?.body ?? '',
    species: article?.species ?? [],
    published: article?.published ?? true,
  };
}

export function toArticleInput(values: ArticleFormValues): CreateKnowledgeArticleBody {
  const species = [...new Set(values.species.map((s) => s.trim().toLowerCase()).filter(Boolean))];
  return {
    clinicId: values.clinicId || null,
    title: values.title.trim(),
    body: values.body.trim(),
    species: species.length ? species : null,
    published: values.published,
  };
}

export type BodyBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] };

const BULLET = /^\s*[-*•]\s+/;

export function bodyBlocks(body: string): BodyBlock[] {
  return body
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block): BodyBlock => {
      const lines = block.split('\n').map((line) => line.trim());
      if (lines.every((line) => BULLET.test(line)))
        return { kind: 'list', items: lines.map((line) => line.replace(BULLET, '')) };
      return { kind: 'paragraph', text: lines.join(' ') };
    });
}
