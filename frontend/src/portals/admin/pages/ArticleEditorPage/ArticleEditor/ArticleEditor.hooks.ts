import { useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import type { KnowledgeArticle } from '../../../../../api/generated';
import {
  createKnowledgeArticleMutation,
  updateKnowledgeArticleMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../../api/problems';
import { adminPath } from '../../../../../app/paths';
import { noticeOf } from '../../../../../lib/navigationNotice';
import { toArticleInput } from '../ArticleEditorPage.helpers';
import type { ArticleFormValues } from '../ArticleEditorPage.types';
import { isFieldPath } from './ArticleEditor.helpers';

export function useArticleSave(
  article: KnowledgeArticle | undefined,
  form: UseFormReturn<ArticleFormValues>,
) {
  const navigate = useNavigate();
  const location = useLocation();
  const create = useMutation(createKnowledgeArticleMutation());
  const update = useMutation(updateKnowledgeArticleMutation());
  const leaving = useRef(false);
  const [savedMessage, setSavedMessage] = useState(() => noticeOf(location.state));

  function showErrors(err: unknown) {
    const details = fieldErrorsOf(err);
    for (const issue of details)
      if (isFieldPath(issue.path)) form.setError(issue.path, { message: issue.message });
    if (!details.some((detail) => isFieldPath(detail.path)))
      form.setError('root', { message: errorMessage(err, SAVE_FAILED) });
  }

  function opened(created: KnowledgeArticle) {
    leaving.current = true;
    void navigate(adminPath.article(created.id), { replace: true, state: { notice: 'Article created' } });
  }

  function submit(values: ArticleFormValues) {
    const body = toArticleInput(values);
    if (!article) {
      create.mutate({ body }, { onSuccess: opened, onError: showErrors });
      return;
    }
    update.mutate(
      { path: { id: article.id }, body },
      {
        onSuccess: () => {
          form.reset(values);
          setSavedMessage('Saved');
        },
        onError: showErrors,
      },
    );
  }

  return {
    saving: create.isPending || update.isPending,
    submit,
    leaving,
    savedMessage,
    clearSavedMessage: () => setSavedMessage(null),
  };
}
