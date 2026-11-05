import type { KnowledgeArticle } from '../../../../api/generated';
import { toShortId } from '../../../../lib/ids';

export function articleHref(article: KnowledgeArticle): string {
  return `/admin/knowledge/${toShortId(article.id)}`;
}

export function speciesText(article: KnowledgeArticle): string {
  return article.species?.length ? article.species.join(', ') : 'All species';
}
