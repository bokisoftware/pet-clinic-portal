import type { AdminClinic, KnowledgeArticle } from '../../../../../api/generated';

export type Props = { article?: KnowledgeArticle | undefined; clinics: AdminClinic[] };
