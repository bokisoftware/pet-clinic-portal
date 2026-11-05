import './ArticleEditorPage.css';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import { useBlocker, useNavigate, useParams } from 'react-router';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../api/apiError';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { ErrorState } from '../../../../components/ErrorState';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { toShortId, toUuid } from '../../../../lib/ids';
import { articleValuesOf, toArticleInput } from './article';
import type { ArticleFormValues } from './article.types';
import { ArticleBodyEditor } from './ArticleBodyEditor';
import { ArticleDetails } from './ArticleDetails';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  createKnowledgeArticleMutation,
  draftKnowledgeArticleMutation,
  listKnowledgeArticlesOptions,
  updateKnowledgeArticleMutation,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import { NO_REFRESH } from '../../../../api/queryClient';
import { bodyResolver } from '../../../../lib/bodyResolver';
import { zCreateKnowledgeArticleBody } from '../../../../api/generated/portal/zod.gen';

const FIELD_PATHS = ['title', 'body', 'clinicId'] as const;

function isFieldPath(path: string): path is (typeof FIELD_PATHS)[number] {
  return (FIELD_PATHS as readonly string[]).includes(path);
}

export function ArticleEditorPage() {
  const { articleId: articleParam } = useParams();
  const isNew = articleParam === undefined || articleParam === 'new';
  const articleId = isNew ? undefined : toUuid(articleParam);
  const navigate = useNavigate();
  const articles = useQuery(listKnowledgeArticlesOptions());
  const clinics = useQuery(listAllClinicsOptions());
  const create = useMutation(createKnowledgeArticleMutation());
  const update = useMutation(updateKnowledgeArticleMutation());
  const draft = useMutation({ ...draftKnowledgeArticleMutation(), meta: NO_REFRESH });
  const article = articles.data?.find((a) => a.id === articleId);
  const form = useForm<ArticleFormValues>({
    defaultValues: articleValuesOf(undefined),
    resolver: bodyResolver(zCreateKnowledgeArticleBody, toArticleInput),
  });
  const { isDirty, isSubmitting } = form.formState;
  const rootError = form.formState.errors.root?.message;
  const title = form.watch('title');
  const leaving = useRef(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [confirmDraft, setConfirmDraft] = useState(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && !isSubmitting && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    leaving.current = false;
  }, [articleId]);

  useEffect(() => {
    if (article && !form.formState.isDirty) form.reset(articleValuesOf(article));
  }, [article, form]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  async function submit(values: ArticleFormValues) {
    try {
      if (article) {
        await update.mutateAsync({ path: { id: article.id }, body: toArticleInput(values) });
        form.reset(values);
        setSavedMessage('Saved');
      } else {
        const created = await create.mutateAsync({ body: toArticleInput(values) });
        form.reset(values);
        leaving.current = true;
        setSavedMessage('Article created');
        void navigate(`/admin/knowledge/${toShortId(created.id)}`, { replace: true });
      }
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const d of details) if (isFieldPath(d.path)) form.setError(d.path, { message: d.message });
      if (!details.some((d) => isFieldPath(d.path)))
        form.setError('root', {
          message: errorMessage(err, SAVE_FAILED),
        });
    }
  }

  async function writeDraft() {
    setConfirmDraft(false);
    setDraftError(null);
    try {
      const { title: draftTitle, species } = toArticleInput(form.getValues());
      const result = await draft.mutateAsync({ body: { title: draftTitle, species: species ?? [] } });
      form.setValue('body', result.body, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setDraftError(errorMessage(error, 'The draft could not be written. Try again.'));
    }
  }

  const loading = articles.isPending || clinics.isPending;
  const missing = !isNew && articles.isSuccess && !articles.isFetching && !article;

  return (
    <section className="article-editor-page" data-testid="article-editor-page">
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <PageHeader
          back={{ to: '/admin/knowledge', label: 'Knowledge', testId: 'back-to-knowledge-link' }}
          title={isNew ? 'New article' : title.trim() || article?.title || 'Article'}
          actions={
            !loading &&
            !missing && (
              <Button
                type="submit"
                variant="contained"
                disabled={isSubmitting || (!isNew && !isDirty)}
                data-testid="save-article-button"
              >
                {isNew ? 'Create article' : isSubmitting ? 'Saving' : 'Save'}
              </Button>
            )
          }
        />
        {loading && <LoadingState label="Loading article" />}
        {articles.isError && (
          <ErrorState message="The article could not be loaded." onRetry={() => void articles.refetch()} />
        )}
        {missing && <ErrorState message="No article with this id." />}
        {!loading && !missing && (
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
                    draftError={draftError}
                    onDraft={() => {
                      if (field.value.trim()) setConfirmDraft(true);
                      else void writeDraft();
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
              clinics={(clinics.data ?? []).filter((c) => !c.demoSandbox || c.id === article?.clinicId)}
              article={article}
            />
          </div>
        )}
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
