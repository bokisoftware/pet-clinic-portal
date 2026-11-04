import type { Control } from 'react-hook-form';
import type { Clinic, KnowledgeArticle } from '../../../../../api/generated/portal';
import type { ArticleFormValues } from '../article.types';

export type Props = {
  control: Control<ArticleFormValues>;
  clinics: Clinic[];
  article: KnowledgeArticle | undefined;
};
