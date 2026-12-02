import './ArticleEditor.css';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { draftKnowledgeArticleMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { zCreateKnowledgeArticleBody } from '../../../../../api/generated/zod.gen';
import { errorMessage } from '../../../../../api/problems';
import { NO_REFRESH } from '../../../../../api/queryClient';
import { adminPath } from '../../../../../app/paths';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { PageHeader } from '../../../../../components/ui/PageHeader';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { useLeaveGuard } from '../../../../../hooks/useLeaveGuard';
import { articleValuesOf, toArticleInput } from '../ArticleEditorPage';
import { useArticleSave } from './ArticleEditor.hooks';
import type { ArticleFormValues } from '../ArticleEditorPage';
import { ArticleBodyEditor } from '../ArticleBodyEditor';
import { ArticleDelete } from '../ArticleDelete';
import { ArticleDetails } from '../ArticleDetails';
import type { AdminClinic, KnowledgeArticle } from '../../../../../api/generated';

export const FIELD_PATHS = ['title', 'body', 'clinicId'] as const;

export function isFieldPath(path: string): path is (typeof FIELD_PATHS)[number] {
  return FIELD_PATHS.some((field) => field === path);
}

function saveLabel(isNew: boolean, saving: boolean): string {
  if (isNew) return 'Create article';
  return saving ? 'Saving' : 'Save';
}

export type Props = { article?: KnowledgeArticle | undefined; clinics: AdminClinic[] };

export function ArticleEditor({ article, clinics }: Props) {
  const isNew = article === undefined;
  const draft = useMutation({ ...draftKnowledgeArticleMutation(), meta: NO_REFRESH });
  const form = useForm<ArticleFormValues>({
    defaultValues: articleValuesOf(article),
    resolver: bodyResolver(zCreateKnowledgeArticleBody, toArticleInput),
  });
  const { isDirty } = form.formState;
  const save = useArticleSave(article, form);
  const { saving } = save;
  const rootError = form.formState.errors.root?.message;
  const title = useWatch({ control: form.control, name: 'title' });
  const [confirmDraft, setConfirmDraft] = useState(false);
  const blocker = useLeaveGuard(isDirty && !saving, save.leaving);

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
      <form onSubmit={(event) => void form.handleSubmit(save.submit)(event)} noValidate>
        <PageHeader
          back={{ to: adminPath.knowledge(), label: 'Knowledge', testId: 'back-to-knowledge-link' }}
          title={isNew ? 'New article' : title.trim() || article?.title || 'Article'}
          actions={
            <>
              {article && <ArticleDelete articleId={article.id} title={article.title} />}
              <Button
                type="submit"
                variant="contained"
                disabled={saving || (!isNew && !isDirty)}
                data-testid="save-article-button"
              >
                {saveLabel(isNew, saving)}
              </Button>
            </>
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
            clinics={clinics.filter((clinic) => !clinic.demoSandbox || clinic.id === article?.clinicId)}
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
        open={save.savedMessage !== null}
        autoHideDuration={2500}
        onClose={save.clearSavedMessage}
        message={save.savedMessage}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </section>
  );
}
