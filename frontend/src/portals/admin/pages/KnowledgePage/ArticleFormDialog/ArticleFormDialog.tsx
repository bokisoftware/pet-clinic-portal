import './ArticleFormDialog.css'
import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Alert from '@mui/material/Alert'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import { useDraftArticle } from '../../../../../api/hooks/useKnowledge'
import { ApiError, fieldErrorsOf } from '../../../../../api/client'
import type { Clinic, CreateArticleInput, KnowledgeArticle } from '../../../../../api/types'

export type ArticleFormValues = {
  clinicId: string
  title: string
  body: string
  species: string
  published: boolean
}

export function toArticleInput(v: ArticleFormValues): CreateArticleInput {
  const species = v.species
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  return {
    clinicId: v.clinicId || null,
    title: v.title.trim(),
    body: v.body.trim(),
    species: species.length ? species : null,
    published: v.published,
  }
}

type Props = {
  open: boolean
  article?: KnowledgeArticle | undefined
  clinics: Clinic[]
  onSubmit: (body: CreateArticleInput) => Promise<void>
  onClose: () => void
}

export function ArticleFormDialog({ open, article, clinics, onSubmit, onClose }: Props) {
  const form = useForm<ArticleFormValues>({
    defaultValues: { clinicId: '', title: '', body: '', species: '', published: true },
  })
  const rootError = form.formState.errors.root?.message
  const draft = useDraftArticle()
  const [draftError, setDraftError] = useState<string | null>(null)
  const title = form.watch('title')
  const body = form.watch('body')

  async function draftBody() {
    setDraftError(null)
    try {
      const { species } = toArticleInput(form.getValues())
      const result = await draft.mutateAsync({ title: title.trim(), species: species ?? [] })
      form.setValue('body', result.body, { shouldDirty: true, shouldValidate: true })
    } catch (error) {
      setDraftError(error instanceof ApiError ? error.message : 'The draft could not be written. Try again.')
    }
  }

  useEffect(() => {
    if (open) {
      form.reset({
        clinicId: article?.clinicId ?? '',
        title: article?.title ?? '',
        body: article?.body ?? '',
        species: article?.species?.join(', ') ?? '',
        published: article?.published ?? true,
      })
    }
  }, [open, article, form])

  async function submit(values: ArticleFormValues) {
    try {
      await onSubmit(toArticleInput(values))
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details)
        if (d.path === 'title' || d.path === 'body' || d.path === 'clinicId')
          form.setError(d.path, { message: d.message })
      if (details.length === 0)
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
    }
  }

  return (
    <Dialog
      className="article-form-dialog"
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      data-testid="article-form-dialog"
    >
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <DialogTitle>{article ? 'Edit article' : 'New article'}</DialogTitle>
        <DialogContent className="content">
          <div className="row">
            <Controller
              name="title"
              control={form.control}
              rules={{ required: 'Title is required' }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Title"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{ htmlInput: { 'data-testid': 'article-title-input' } }}
                />
              )}
            />
            <Controller
              name="clinicId"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  select
                  label="Scope"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{
                    select: { native: true },
                    inputLabel: { shrink: true },
                    htmlInput: { 'data-testid': 'article-clinic-select' },
                  }}
                >
                  <option value="">All clinics</option>
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </TextField>
              )}
            />
          </div>
          <Controller
            name="species"
            control={form.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Species"
                fullWidth
                slotProps={{ htmlInput: { 'data-testid': 'article-species-input' } }}
              />
            )}
          />
          {!body.trim() && (
            <div className="draft">
              <Button
                variant="outlined"
                startIcon={<AutoAwesomeIcon />}
                disabled={!title.trim() || draft.isPending}
                onClick={() => void draftBody()}
                data-testid="draft-article-button"
              >
                {draft.isPending ? 'Writing a draft' : 'Draft with AI'}
              </Button>
              {draftError && (
                <Alert severity="error" data-testid="draft-article-error">
                  {draftError}
                </Alert>
              )}
            </div>
          )}
          <Controller
            name="body"
            control={form.control}
            rules={{ required: 'Body is required' }}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Body"
                fullWidth
                multiline
                minRows={10}
                disabled={draft.isPending}
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'article-body-input' } }}
              />
            )}
          />
          <Controller
            name="published"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                label="Published"
                control={
                  <Checkbox
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                    data-testid="article-published-checkbox"
                  />
                }
              />
            )}
          />
          {rootError && (
            <Alert severity="error" data-testid="article-form-error">
              {rootError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions className="actions">
          <Button onClick={onClose} data-testid="cancel-button">
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={form.formState.isSubmitting}
            data-testid="save-article-button"
          >
            {article ? 'Save' : 'Create article'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
