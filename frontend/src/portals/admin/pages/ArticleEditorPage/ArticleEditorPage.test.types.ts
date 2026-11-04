import type { CreateKnowledgeArticleBody } from '../../../../api/generated/portal';

export type PatchedArticle = { id: string; body: Partial<CreateKnowledgeArticleBody> };
