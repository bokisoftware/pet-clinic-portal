import { FIELD_PATHS } from './ArticleEditor.constants';

export function isFieldPath(path: string): path is (typeof FIELD_PATHS)[number] {
  return (FIELD_PATHS as readonly string[]).includes(path);
}
