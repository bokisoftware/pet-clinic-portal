import { ApiError } from '../../../../../api/client';

export async function nullWhenMissing<T>(load: () => Promise<{ data: T }>): Promise<T | null> {
  try {
    return (await load()).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
