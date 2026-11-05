import { isProblem } from '../../../../../api/problems';
import { type Loaded } from './nullWhenMissing.types';

export async function nullWhenMissing<T>(load: () => Promise<Loaded<T>>): Promise<T | null> {
  try {
    return (await load()).data;
  } catch (error) {
    if (isProblem(error) && error.status === 404) return null;
    throw error;
  }
}
