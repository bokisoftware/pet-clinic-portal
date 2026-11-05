import type { KnowledgeArticle } from '../../../../api/generated';
import { adminPath } from '../../../../app/paths';

export function articleHref(article: KnowledgeArticle): string {
  return adminPath.article(article.id);
}

export function speciesText(article: KnowledgeArticle): string {
  return article.species?.length ? article.species.join(', ') : 'All species';
}
