import type { KnowledgeArticle } from '../../../../api/generated';
import { adminPath } from '../../../../app/paths';

export function articleHref(article: KnowledgeArticle): string {
  return adminPath.article(article.id);
}

export function speciesText(article: KnowledgeArticle): string {
  if (!article.species?.length) return 'All species';
  const text = article.species.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
