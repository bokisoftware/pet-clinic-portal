import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError, fieldErrorsOf } from '../api/client'
import { useSaveBarSection } from './saveBar'

export function applyServerErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown): void {
  const details = fieldErrorsOf(error)
  const values = form.getValues()
  let placed = false
  for (const detail of details) {
    const field = detail.path.split('.')[0] ?? ''
    if (field in values) {
      form.setError(detail.path as Path<T>, { message: detail.message })
      placed = true
    }
  }
  if (!placed)
    form.setError('root', {
      message: error instanceof ApiError ? error.message : 'Saving failed. Try again.',
    })
}

export function useSaveBarForm<T extends FieldValues>(
  id: string,
  form: UseFormReturn<T>,
  persist: (values: T) => Promise<void>,
): void {
  useSaveBarSection(id, {
    dirty: form.formState.isDirty,
    save: async () => {
      let saved = false
      await form.handleSubmit(async (values) => {
        try {
          await persist(values)
          form.reset(values)
          saved = true
        } catch (error) {
          applyServerErrors(form, error)
        }
      })()
      return saved
    },
    discard: () => form.reset(),
  })
}
