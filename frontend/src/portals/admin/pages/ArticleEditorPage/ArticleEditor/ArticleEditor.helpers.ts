import { FIELD_PATHS } from './ArticleEditor.constants';

export function isFieldPath(path: string): path is (typeof FIELD_PATHS)[number] {
  return FIELD_PATHS.some((field) => field === path);
}

export function saveLabel(isNew: boolean, saving: boolean): string {
  if (isNew) return 'Create article';
  return saving ? 'Saving' : 'Save';
}
