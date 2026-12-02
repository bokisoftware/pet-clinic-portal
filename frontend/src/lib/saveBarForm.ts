import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../api/problems';
import { isFormPath } from './formPaths';
import { useSaveBarSection } from './saveBar';
import type { Path } from 'react-hook-form';

export type ServerField<T extends FieldValues> = (path: string) => Path<T> | 'root' | undefined;

export function applyServerErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  error: unknown,
  fieldOf?: ServerField<T>,
): void {
  const values = form.getValues();
  const place: ServerField<T> = fieldOf ?? ((path) => (isFormPath(values, path) ? path : undefined));
  let placed = false;
  for (const detail of fieldErrorsOf(error)) {
    const field = place(detail.path);
    if (!field) continue;
    form.setError(field, { message: detail.message });
    placed = true;
  }
  if (!placed) form.setError('root', { message: errorMessage(error, SAVE_FAILED) });
}

export function useSaveBarForm<T extends FieldValues>(
  id: string,
  form: UseFormReturn<T>,
  persist: (values: T) => Promise<void>,
  fieldOf?: ServerField<T>,
): void {
  useSaveBarSection(id, {
    dirty: form.formState.isDirty,
    save: async () => {
      let saved = false;
      await form.handleSubmit(async (values) => {
        try {
          await persist(values);
          form.reset(values, { keepDirtyValues: false });
          saved = true;
        } catch (error) {
          applyServerErrors(form, error, fieldOf);
        }
      })();
      return saved;
    },
    discard: () => form.reset(undefined, { keepDirtyValues: false }),
  });
}
