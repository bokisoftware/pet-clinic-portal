import type { CreateKnowledgeArticleBody } from '../../../../api/generated';

export type PatchedArticle = { id: string; body: Partial<CreateKnowledgeArticleBody> };
