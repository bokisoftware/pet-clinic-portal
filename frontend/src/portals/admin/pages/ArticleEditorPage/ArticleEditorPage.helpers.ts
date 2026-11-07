import type { CreateKnowledgeArticleBody, KnowledgeArticle } from '../../../../api/generated';
import { toUuid } from '../../../../lib/ids';
import type { ArticleFormValues, ArticlesLoad, ArticleView, BodyBlock } from './ArticleEditorPage.types';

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
  const species = [...new Set(values.species.map((name) => name.trim().toLowerCase()).filter(Boolean))];
  return {
    clinicId: values.clinicId || null,
    title: values.title.trim(),
    body: values.body.trim(),
    species: species.length ? species : null,
    published: values.published,
  };
}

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

export function articleViewOf(param: string | undefined, load: ArticlesLoad): ArticleView {
  const isNew = param === undefined || param === 'new';
  const articleId = isNew ? undefined : toUuid(param);
  const article = load.articles?.find((candidate) => candidate.id === articleId);
  if (load.loaded && !load.clinicsPending && (isNew || article)) return { state: 'ready', article };
  if (load.failed) return { state: 'failed', isNew };
  if (!isNew && !article && load.loaded && !load.fetching) return { state: 'missing', isNew };
  return { state: 'loading', isNew };
}
