import { ApiError } from '../../../../../api/apiError';
import { type Loaded } from './nullWhenMissing.types';

export async function nullWhenMissing<T>(load: () => Promise<Loaded<T>>): Promise<T | null> {
  try {
    return (await load()).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
