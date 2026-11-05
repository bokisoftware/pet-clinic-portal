import './ArticleEditor.css';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';
import type { KnowledgeArticle } from '../../../../../api/generated';
import {
  createKnowledgeArticleMutation,
  draftKnowledgeArticleMutation,
  listKnowledgeArticlesOptions,
  updateKnowledgeArticleMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { zCreateKnowledgeArticleBody } from '../../../../../api/generated/zod.gen';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../../api/problems';
import { NO_REFRESH } from '../../../../../api/queryClient';
import { adminPath } from '../../../../../app/paths';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { PageHeader } from '../../../../../components/ui/PageHeader';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { noticeOf } from '../../../../../lib/navigationNotice';
import { useLeaveGuard } from '../../../../../lib/useLeaveGuard';
import { articleValuesOf, toArticleInput } from '../ArticleEditorPage.helpers';
import type { ArticleFormValues } from '../ArticleEditorPage.types';
import { ArticleBodyEditor } from '../ArticleBodyEditor';
import { ArticleDetails } from '../ArticleDetails';
import { isFieldPath, saveLabel } from './ArticleEditor.helpers';
import type { Props } from './ArticleEditor.types';

export function ArticleEditor({ article, clinics }: Props) {
  const isNew = article === undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const create = useMutation(createKnowledgeArticleMutation());
  const update = useMutation(updateKnowledgeArticleMutation());
  const draft = useMutation({ ...draftKnowledgeArticleMutation(), meta: NO_REFRESH });
  const form = useForm<ArticleFormValues>({
    defaultValues: articleValuesOf(article),
    resolver: bodyResolver(zCreateKnowledgeArticleBody, toArticleInput),
  });
  const { isDirty } = form.formState;
  const saving = create.isPending || update.isPending;
  const rootError = form.formState.errors.root?.message;
  const title = useWatch({ control: form.control, name: 'title' });
  const leaving = useRef(false);
  const [savedMessage, setSavedMessage] = useState(() => noticeOf(location.state));
  const [confirmDraft, setConfirmDraft] = useState(false);
  const blocker = useLeaveGuard(isDirty && !saving, leaving);

  function showErrors(err: unknown) {
    const details = fieldErrorsOf(err);
    for (const d of details) if (isFieldPath(d.path)) form.setError(d.path, { message: d.message });
    if (!details.some((d) => isFieldPath(d.path)))
      form.setError('root', { message: errorMessage(err, SAVE_FAILED) });
  }

  function opened(created: KnowledgeArticle) {
    queryClient.setQueryData(listKnowledgeArticlesOptions().queryKey, (list) =>
      list ? [...list, created] : [created],
    );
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

  function writeDraft() {
    setConfirmDraft(false);
    const { title: draftTitle, species } = toArticleInput(form.getValues());
    draft.mutate(
      { body: { title: draftTitle, species: species ?? [] } },
      {
        onSuccess: (result) =>
          form.setValue('body', result.body, { shouldDirty: true, shouldValidate: true }),
      },
    );
  }

  return (
    <section className="article-editor" data-testid="article-editor-page">
      <form onSubmit={(event) => void form.handleSubmit(submit)(event)} noValidate>
        <PageHeader
          back={{ to: adminPath.knowledge(), label: 'Knowledge', testId: 'back-to-knowledge-link' }}
          title={isNew ? 'New article' : title.trim() || article?.title || 'Article'}
          actions={
            <Button
              type="submit"
              variant="contained"
              disabled={saving || (!isNew && !isDirty)}
              data-testid="save-article-button"
            >
              {saveLabel(isNew, saving)}
            </Button>
          }
        />
        <div className="layout">
          <Paper variant="outlined" className="main">
            <Controller
              name="title"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Title"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{
                    htmlInput: { 'data-testid': 'article-title-input', className: 'title-input' },
                  }}
                />
              )}
            />
            <Controller
              name="body"
              control={form.control}
              render={({ field, fieldState }) => (
                <ArticleBodyEditor
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  inputRef={field.ref}
                  error={fieldState.error?.message}
                  canDraft={title.trim().length > 0}
                  drafting={draft.isPending}
                  draftError={
                    draft.isError
                      ? errorMessage(draft.error, 'The draft could not be written. Try again.')
                      : null
                  }
                  onDraft={() => {
                    if (field.value.trim()) setConfirmDraft(true);
                    else writeDraft();
                  }}
                />
              )}
            />
            {rootError && (
              <Alert severity="error" data-testid="article-form-error">
                {rootError}
              </Alert>
            )}
          </Paper>
          <ArticleDetails
            control={form.control}
            clinics={clinics.filter((c) => !c.demoSandbox || c.id === article?.clinicId)}
            article={article}
          />
        </div>
      </form>
      <ConfirmDialog
        open={confirmDraft}
        title="Replace the body with an AI draft?"
        confirmLabel="Replace body"
        onConfirm={writeDraft}
        onClose={() => setConfirmDraft(false)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
      <Snackbar
        open={savedMessage !== null}
        autoHideDuration={2500}
        onClose={() => setSavedMessage(null)}
        message={savedMessage}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </section>
  );
}
