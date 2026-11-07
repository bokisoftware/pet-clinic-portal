import type { KnowledgeArticle } from '../../../../api/generated';

export type ArticleFormValues = {
  clinicId: string;
  title: string;
  body: string;
  species: string[];
  published: boolean;
};

export type BodyBlock = { kind: 'paragraph'; text: string } | { kind: 'list'; items: string[] };

export type ArticlesLoad = {
  articles: KnowledgeArticle[] | undefined;
  loaded: boolean;
  fetching: boolean;
  failed: boolean;
  clinicsPending: boolean;
};

export type ArticleView =
  | { state: 'ready'; article: KnowledgeArticle | undefined }
  | { state: 'failed' | 'missing' | 'loading'; isNew: boolean };
