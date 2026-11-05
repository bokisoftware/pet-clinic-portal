import type { Control } from 'react-hook-form';
import type { Clinic, KnowledgeArticle } from '../../../../../api/generated';
import type { ArticleFormValues } from '../ArticleEditorPage.types';

export type Props = {
  control: Control<ArticleFormValues>;
  clinics: Clinic[];
  article: KnowledgeArticle | undefined;
};
